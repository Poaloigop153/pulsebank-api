import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { paginate } from '../common/dto/pagination-query.dto';
import { AccountStatus, Role, TransactionStatus } from '../common/enums';
import { AuthUser, isStaff } from '../common/interfaces/auth-user.interface';
import { generateAccountNumber } from '../common/utils/generators';
import { Transaction } from '../transactions/transaction.entity';
import { UsersService } from '../users/users.service';
import { Account } from './account.entity';
import {
  CreateAccountDto,
  QueryAccountsDto,
  UpdateAccountDto,
  UpdateAccountStatusDto,
} from './dto/account.dto';

export const MAX_OPEN_ACCOUNTS_PER_CUSTOMER = 5;

@Injectable()
export class AccountsService {
  constructor(
    @InjectRepository(Account)
    private readonly accountsRepository: Repository<Account>,
    @InjectRepository(Transaction)
    private readonly transactionsRepository: Repository<Transaction>,
    private readonly usersService: UsersService,
  ) {}

  /** Base query: account + a safe subset of the owner's fields (no password, etc.). */
  private baseQuery(): SelectQueryBuilder<Account> {
    return this.accountsRepository
      .createQueryBuilder('account')
      .leftJoin('account.owner', 'owner')
      .addSelect(['owner.id', 'owner.fullName', 'owner.email']);
  }

  /** Customers may only touch their own accounts; staff/admin may touch any. */
  assertCanAccess(account: Account, user: AuthUser): void {
    if (!isStaff(user) && account.userId !== user.id) {
      throw new ForbiddenException('You do not have access to this account');
    }
  }

  async create(dto: CreateAccountDto, user: AuthUser): Promise<Account> {
    let ownerId = user.id;
    if (dto.userId && dto.userId !== user.id) {
      if (!isStaff(user)) {
        throw new ForbiddenException('Customers can only open accounts for themselves');
      }
      ownerId = dto.userId;
    }

    const owner = await this.usersService.findOne(ownerId);
    if (owner.role !== Role.CUSTOMER) {
      throw new BadRequestException('Bank accounts can only be opened for customers');
    }

    const openCount = await this.accountsRepository
      .createQueryBuilder('a')
      .where('a.user_id = :ownerId', { ownerId })
      .andWhere('a.status != :closed', { closed: AccountStatus.CLOSED })
      .getCount();
    if (openCount >= MAX_OPEN_ACCOUNTS_PER_CUSTOMER) {
      throw new UnprocessableEntityException(
        `A customer can have at most ${MAX_OPEN_ACCOUNTS_PER_CUSTOMER} open accounts`,
      );
    }

    const account = this.accountsRepository.create({
      accountNumber: await this.uniqueAccountNumber(),
      type: dto.type,
      nickname: dto.nickname ?? null,
      balance: 0,
      currency: 'PHP',
      status: AccountStatus.ACTIVE,
      userId: ownerId,
    });
    const saved = await this.accountsRepository.save(account);
    return this.findOne(saved.id, user);
  }

  async findAll(user: AuthUser, query: QueryAccountsDto) {
    const { page, limit, status, type, userId } = query;
    const qb = this.baseQuery().orderBy('account.id', 'ASC');

    if (!isStaff(user)) qb.andWhere('account.user_id = :me', { me: user.id });
    else if (userId) qb.andWhere('account.user_id = :userId', { userId });
    if (status) qb.andWhere('account.status = :status', { status });
    if (type) qb.andWhere('account.type = :type', { type });

    const [accounts, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return paginate(accounts, total, page, limit);
  }

  async findOne(id: number, user: AuthUser): Promise<Account> {
    const account = await this.baseQuery().where('account.id = :id', { id }).getOne();
    if (!account) throw new NotFoundException(`Account #${id} not found`);
    this.assertCanAccess(account, user);
    return account;
  }

  async update(id: number, dto: UpdateAccountDto, user: AuthUser): Promise<Account> {
    const account = await this.findOne(id, user);
    if (account.status === AccountStatus.CLOSED) {
      throw new UnprocessableEntityException('Closed accounts cannot be modified');
    }
    await this.accountsRepository.update(id, { type: dto.type, nickname: dto.nickname || null });
    return this.findOne(id, user);
  }

  /** Staff: freeze or re-activate an account. */
  async updateStatus(id: number, dto: UpdateAccountStatusDto, user: AuthUser): Promise<Account> {
    const account = await this.findOne(id, user);
    if (account.status === AccountStatus.CLOSED) {
      throw new UnprocessableEntityException('Closed accounts cannot be reopened');
    }
    if (account.status === dto.status) {
      throw new ConflictException(`Account is already ${dto.status}`);
    }
    await this.accountsRepository.update(id, { status: dto.status, statusReason: dto.reason });
    return this.findOne(id, user);
  }

  /**
   * DELETE = close the account. The row is kept (soft close) because its
   * transaction history must be preserved for auditing.
   */
  async close(id: number, user: AuthUser): Promise<void> {
    const account = await this.findOne(id, user);
    if (account.status === AccountStatus.CLOSED) {
      throw new UnprocessableEntityException('Account is already closed');
    }
    if (account.balance !== 0) {
      throw new UnprocessableEntityException(
        `Account still has a balance of ${account.balance.toFixed(2)} ${account.currency}. Withdraw or transfer it first.`,
      );
    }
    const onHold = await this.transactionsRepository.count({
      where: [
        { sourceAccountId: id, status: TransactionStatus.ON_HOLD },
        { destinationAccountId: id, status: TransactionStatus.ON_HOLD },
      ],
    });
    if (onHold > 0) {
      throw new UnprocessableEntityException('Account has transactions on hold pending fraud review');
    }
    await this.accountsRepository.update(id, {
      status: AccountStatus.CLOSED,
      statusReason: isStaff(user) ? `Closed by staff (user #${user.id})` : 'Closed by account holder',
    });
  }

  /** Ids of every account owned by a user (used to scope customer queries). */
  async findIdsByOwner(userId: number): Promise<number[]> {
    const rows = await this.accountsRepository.find({ select: { id: true }, where: { userId } });
    return rows.map((r) => r.id);
  }

  countByOwner(userId: number): Promise<number> {
    return this.accountsRepository.count({ where: { userId } });
  }

  private async uniqueAccountNumber(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt++) {
      const accountNumber = generateAccountNumber();
      if (!(await this.accountsRepository.exists({ where: { accountNumber } }))) return accountNumber;
    }
    throw new ConflictException('Could not generate a unique account number, please retry');
  }
}
