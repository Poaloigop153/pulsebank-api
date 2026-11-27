import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { Account } from '../accounts/account.entity';
import { AccountsService } from '../accounts/accounts.service';
import { paginate } from '../common/dto/pagination-query.dto';
import { AccountStatus, TransactionStatus, TransactionType } from '../common/enums';
import { AuthUser, isStaff } from '../common/interfaces/auth-user.interface';
import { generateReferenceNo } from '../common/utils/generators';
import { addMoney, subtractMoney } from '../common/utils/money';
import { FraudDetectionService, FraudEvaluation } from '../fraud/fraud-detection.service';
import {
  AccountHistoryQueryDto,
  DepositDto,
  QueryTransactionsDto,
  ReverseTransactionDto,
  TransferDto,
  UpdateTransactionDto,
  WithdrawDto,
} from './dto/transaction.dto';
import { Transaction } from './transaction.entity';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private readonly transactionsRepository: Repository<Transaction>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly accountsService: AccountsService,
    private readonly fraudDetection: FraudDetectionService,
  ) {}

  // ---------------------------------------------------------------------------
  // Money movement (each runs inside ONE database transaction)
  // ---------------------------------------------------------------------------

  async deposit(dto: DepositDto, user: AuthUser): Promise<Transaction> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const account = await this.lockAccount(manager, dto.accountId);
      this.accountsService.assertCanAccess(account, user);
      this.assertActive(account, 'Account');

      await this.credit(manager, account, dto.amount);
      return this.record(manager, {
        type: TransactionType.DEPOSIT,
        amount: dto.amount,
        destinationAccountId: account.id,
        description: dto.description ?? 'Cash deposit',
        initiatedById: user.id,
        status: TransactionStatus.COMPLETED,
      });
    });
    return this.findOne(saved.id, user);
  }

  async withdraw(dto: WithdrawDto, user: AuthUser): Promise<Transaction> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const account = await this.lockAccount(manager, dto.accountId);
      this.accountsService.assertCanAccess(account, user);
      this.assertActive(account, 'Account');
      this.assertSufficientFunds(account, dto.amount);

      const base = {
        type: TransactionType.WITHDRAWAL,
        amount: dto.amount,
        sourceAccountId: account.id,
        description: dto.description ?? 'Cash withdrawal',
        initiatedById: user.id,
      };

      // Fraud screening BEFORE any money moves
      const verdict = await this.fraudDetection.evaluate(manager, {
        type: TransactionType.WITHDRAWAL,
        amount: dto.amount,
        source: account,
      });
      if (verdict.flagged) return this.hold(manager, base, verdict);

      await this.debit(manager, account, dto.amount);
      return this.record(manager, { ...base, status: TransactionStatus.COMPLETED });
    });
    return this.findOne(saved.id, user);
  }

  async transfer(dto: TransferDto, user: AuthUser): Promise<Transaction> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const destinationRef = await manager.findOne(Account, {
        where: { accountNumber: dto.destinationAccountNumber },
      });
      if (!destinationRef) throw new NotFoundException('Destination account not found');
      if (destinationRef.id === dto.sourceAccountId) {
        throw new BadRequestException('Source and destination accounts must be different');
      }

      // Lock both rows in a fixed order (lowest id first) to avoid deadlocks
      const [source, destination] = (await this.lockPair(manager, dto.sourceAccountId, destinationRef.id)) as [
        Account,
        Account,
      ];
      this.accountsService.assertCanAccess(source, user);
      this.assertActive(source, 'Source account');
      this.assertActive(destination, 'Destination account');
      this.assertSufficientFunds(source, dto.amount);

      const base = {
        type: TransactionType.TRANSFER,
        amount: dto.amount,
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        description: dto.description ?? `Transfer to ${destination.accountNumber}`,
        initiatedById: user.id,
      };

      // Fraud screening BEFORE any money moves
      const verdict = await this.fraudDetection.evaluate(manager, {
        type: TransactionType.TRANSFER,
        amount: dto.amount,
        source,
        destination,
      });
      if (verdict.flagged) return this.hold(manager, base, verdict);

      await this.debit(manager, source, dto.amount);
      await this.credit(manager, destination, dto.amount);
      return this.record(manager, { ...base, status: TransactionStatus.COMPLETED });
    });
    return this.findOne(saved.id, user);
  }

  /**
   * Called when a fraud officer reviews a held transaction (inside their DB transaction).
   *  - approve = true  -> re-validate and execute the transfer/withdrawal now
   *  - approve = false -> block it (FAILED) and freeze the source account
   * Returns the final status of the transaction.
   */
  async resolveHeld(manager: EntityManager, transactionId: number, approve: boolean): Promise<TransactionStatus> {
    const tx = await manager.findOne(Transaction, {
      where: { id: transactionId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!tx) throw new NotFoundException(`Transaction #${transactionId} not found`);
    if (tx.status !== TransactionStatus.ON_HOLD) {
      throw new ConflictException(`Transaction ${tx.referenceNo} is not on hold (status: ${tx.status})`);
    }

    const [source, destination] = await this.lockPair(manager, tx.sourceAccountId, tx.destinationAccountId);

    if (!approve) {
      if (source) {
        await manager.update(Account, source.id, {
          status: AccountStatus.FROZEN,
          statusReason: `Frozen after confirmed fraud on ${tx.referenceNo}`,
        });
      }
      await manager.update(Transaction, tx.id, {
        status: TransactionStatus.FAILED,
        remarks: 'Blocked: confirmed as fraud by fraud officer',
      });
      return TransactionStatus.FAILED;
    }

    // Approved: balances may have changed while the transaction was on hold, so re-check
    const problem =
      (source && source.status !== AccountStatus.ACTIVE && `Source account is ${source.status}`) ||
      (destination && destination.status !== AccountStatus.ACTIVE && `Destination account is ${destination.status}`) ||
      (source && source.balance < tx.amount && 'Insufficient funds at the time of release') ||
      null;
    if (problem) {
      await manager.update(Transaction, tx.id, { status: TransactionStatus.FAILED, remarks: problem });
      return TransactionStatus.FAILED;
    }

    if (source) await this.debit(manager, source, tx.amount);
    if (destination) await this.credit(manager, destination, tx.amount);
    await manager.update(Transaction, tx.id, {
      status: TransactionStatus.COMPLETED,
      remarks: 'Released after fraud review',
    });
    return TransactionStatus.COMPLETED;
  }

  /** Staff: undo a completed transaction by moving the money back. */
  async reverse(id: number, dto: ReverseTransactionDto, user: AuthUser): Promise<Transaction> {
    await this.dataSource.transaction(async (manager) => {
      const tx = await manager.findOne(Transaction, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!tx) throw new NotFoundException(`Transaction #${id} not found`);
      if (tx.status !== TransactionStatus.COMPLETED) {
        throw new UnprocessableEntityException(`Only COMPLETED transactions can be reversed (this one is ${tx.status})`);
      }
      if (tx.type === TransactionType.LOAN_DISBURSEMENT) {
        throw new UnprocessableEntityException('Loan disbursements cannot be reversed');
      }

      const [source, destination] = await this.lockPair(manager, tx.sourceAccountId, tx.destinationAccountId);
      for (const account of [source, destination]) {
        if (account?.status === AccountStatus.CLOSED) {
          throw new UnprocessableEntityException(`Account ${account.accountNumber} is closed`);
        }
      }
      // Money goes back the other way: destination pays, source receives
      if (destination) {
        this.assertSufficientFunds(destination, tx.amount, 'Destination account no longer has enough funds to reverse');
        await this.debit(manager, destination, tx.amount);
      }
      if (source) await this.credit(manager, source, tx.amount);

      await manager.update(Transaction, id, { status: TransactionStatus.REVERSED, remarks: dto.reason });
    });
    return this.findOne(id, user);
  }

  /** Used by the loans module: credit the approved amount to the borrower's account. */
  async postLoanDisbursement(
    manager: EntityManager,
    accountId: number,
    amount: number,
    loanId: number,
    staffId: number,
  ): Promise<Transaction> {
    const account = await this.lockAccount(manager, accountId);
    this.assertActive(account, 'Disbursement account');
    await this.credit(manager, account, amount);
    return this.record(manager, {
      type: TransactionType.LOAN_DISBURSEMENT,
      amount,
      destinationAccountId: account.id,
      description: `Loan #${loanId} disbursement`,
      initiatedById: staffId,
      status: TransactionStatus.COMPLETED,
    });
  }

  // ---------------------------------------------------------------------------
  // Queries
  // ---------------------------------------------------------------------------

  async findAll(user: AuthUser, query: QueryTransactionsDto) {
    const { page, limit, type, status, accountId, from, to } = query;
    const qb = this.baseQuery();

    if (!isStaff(user)) {
      const myIds = await this.accountsService.findIdsByOwner(user.id);
      if (accountId && !myIds.includes(accountId)) {
        throw new ForbiddenException('You do not have access to this account');
      }
      if (myIds.length === 0) return paginate([], 0, page, limit);
      qb.andWhere('(tx.source_account_id IN (:...myIds) OR tx.destination_account_id IN (:...myIds))', { myIds });
    }
    if (accountId) {
      qb.andWhere('(tx.source_account_id = :accountId OR tx.destination_account_id = :accountId)', { accountId });
    }
    if (type) qb.andWhere('tx.type = :type', { type });
    if (status) qb.andWhere('tx.status = :status', { status });
    if (from) qb.andWhere('DATE(tx.created_at) >= :from', { from });
    if (to) qb.andWhere('DATE(tx.created_at) <= :to', { to });

    const [rows, total] = await qb
      .orderBy('tx.createdAt', 'DESC')
      .addOrderBy('tx.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return paginate(rows, total, page, limit);
  }

  /** GET /accounts/:id/transactions - statement of one account */
  async findByAccount(accountId: number, user: AuthUser, query: AccountHistoryQueryDto) {
    await this.accountsService.findOne(accountId, user); // 404 / 403 checks
    return this.findAll(user, { ...query, accountId } as QueryTransactionsDto);
  }

  async findOne(id: number, user: AuthUser): Promise<Transaction> {
    const tx = await this.baseQuery().where('tx.id = :id', { id }).getOne();
    if (!tx) throw new NotFoundException(`Transaction #${id} not found`);
    await this.assertCanView(tx, user);
    return tx;
  }

  /** Only the description (memo) may change - amounts and accounts are immutable. */
  async updateDescription(id: number, dto: UpdateTransactionDto, user: AuthUser): Promise<Transaction> {
    const tx = await this.findOne(id, user);
    if (!isStaff(user) && tx.initiatedById !== user.id) {
      throw new ForbiddenException('You can only edit transactions you initiated');
    }
    await this.transactionsRepository.update(id, { description: dto.description });
    return this.findOne(id, user);
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /** Transaction + only the public fields of the related accounts (no balances of other customers). */
  private baseQuery(): SelectQueryBuilder<Transaction> {
    return this.transactionsRepository
      .createQueryBuilder('tx')
      .leftJoin('tx.sourceAccount', 'src')
      .addSelect(['src.id', 'src.accountNumber'])
      .leftJoin('tx.destinationAccount', 'dst')
      .addSelect(['dst.id', 'dst.accountNumber'])
      .leftJoin('tx.initiatedBy', 'initiator')
      .addSelect(['initiator.id', 'initiator.fullName', 'initiator.role'])
      .leftJoin('tx.fraudAlert', 'alert')
      .addSelect(['alert.id', 'alert.ruleCode', 'alert.riskScore', 'alert.reason', 'alert.status']);
  }

  private async assertCanView(tx: Transaction, user: AuthUser): Promise<void> {
    if (isStaff(user)) return;
    const myIds = await this.accountsService.findIdsByOwner(user.id);
    const involved = [tx.sourceAccountId, tx.destinationAccountId].some((id) => id !== null && myIds.includes(id));
    if (!involved) throw new ForbiddenException('You do not have access to this transaction');
  }

  /** SELECT ... FOR UPDATE: other transactions must wait until we commit. */
  protected async lockAccount(manager: EntityManager, id: number): Promise<Account> {
    const account = await manager.findOne(Account, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!account) throw new NotFoundException(`Account #${id} not found`);
    return account;
  }

  protected async lockPair(
    manager: EntityManager,
    sourceId: number | null,
    destinationId: number | null,
  ): Promise<[Account | null, Account | null]> {
    const ids = [sourceId, destinationId].filter((id): id is number => id !== null).sort((a, b) => a - b);
    const locked = new Map<number, Account>();
    for (const id of ids) locked.set(id, await this.lockAccount(manager, id));
    return [
      sourceId !== null ? locked.get(sourceId)! : null,
      destinationId !== null ? locked.get(destinationId)! : null,
    ];
  }

  protected assertActive(account: Account | null, label: string): void {
    if (account && account.status !== AccountStatus.ACTIVE) {
      throw new UnprocessableEntityException(`${label} ${account.accountNumber} is ${account.status}`);
    }
  }

  protected assertSufficientFunds(account: Account, amount: number, message = 'Insufficient funds'): void {
    if (account.balance < amount) {
      throw new UnprocessableEntityException(
        `${message}. Available balance: ${account.balance.toFixed(2)} ${account.currency}`,
      );
    }
  }

  protected async credit(manager: EntityManager, account: Account, amount: number): Promise<void> {
    account.balance = addMoney(account.balance, amount);
    await manager.update(Account, account.id, { balance: account.balance });
  }

  protected async debit(manager: EntityManager, account: Account, amount: number): Promise<void> {
    account.balance = subtractMoney(account.balance, amount);
    await manager.update(Account, account.id, { balance: account.balance });
  }

  /** Save the transaction as ON_HOLD (no money moves) and open a fraud alert for it. */
  private async hold(manager: EntityManager, data: Partial<Transaction>, verdict: FraudEvaluation): Promise<Transaction> {
    const tx = await this.record(manager, {
      ...data,
      status: TransactionStatus.ON_HOLD,
      remarks: 'On hold pending fraud review',
    });
    await this.fraudDetection.createAlert(manager, tx.id, verdict);
    return tx;
  }

  protected record(manager: EntityManager, data: Partial<Transaction>): Promise<Transaction> {
    return manager.save(Transaction, manager.create(Transaction, { referenceNo: generateReferenceNo(), ...data }));
  }
}
