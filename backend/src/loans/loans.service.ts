import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import { AccountsService } from '../accounts/accounts.service';
import { paginate } from '../common/dto/pagination-query.dto';
import { AccountStatus, LoanStatus } from '../common/enums';
import { AuthUser, isStaff } from '../common/interfaces/auth-user.interface';
import { TransactionsService } from '../transactions/transactions.service';
import { CreateLoanDto, QueryLoansDto, ReviewLoanDto, UpdateLoanDto } from './dto/loan.dto';
import { monthlyAmortization, standardRateForTerm } from './loan-calculator';
import { Loan } from './loan.entity';

@Injectable()
export class LoansService {
  constructor(
    @InjectRepository(Loan)
    private readonly loansRepository: Repository<Loan>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly accountsService: AccountsService,
    private readonly transactionsService: TransactionsService,
  ) {}

  private baseQuery(): SelectQueryBuilder<Loan> {
    return this.loansRepository
      .createQueryBuilder('loan')
      .leftJoin('loan.applicant', 'applicant')
      .addSelect(['applicant.id', 'applicant.fullName', 'applicant.email'])
      .leftJoin('loan.disbursementAccount', 'account')
      .addSelect(['account.id', 'account.accountNumber'])
      .leftJoin('loan.reviewedBy', 'reviewer')
      .addSelect(['reviewer.id', 'reviewer.fullName'])
      .leftJoin('loan.disbursementTransaction', 'disbursement')
      .addSelect(['disbursement.id', 'disbursement.referenceNo']);
  }

  /** Customer applies for a loan. Rate and monthly payment are computed by the bank, not the client. */
  async create(dto: CreateLoanDto, user: AuthUser): Promise<Loan> {
    await this.assertUsableAccount(dto.disbursementAccountId, user);

    const pending = await this.loansRepository.exists({ where: { userId: user.id, status: LoanStatus.PENDING } });
    if (pending) {
      throw new ConflictException('You already have a pending loan application');
    }

    const interestRate = standardRateForTerm(dto.termMonths);
    const loan = this.loansRepository.create({
      userId: user.id,
      disbursementAccountId: dto.disbursementAccountId,
      principal: dto.principal,
      termMonths: dto.termMonths,
      purpose: dto.purpose,
      interestRate,
      monthlyAmortization: monthlyAmortization(dto.principal, interestRate, dto.termMonths),
      status: LoanStatus.PENDING,
    });
    const saved = await this.loansRepository.save(loan);
    return this.findOne(saved.id, user);
  }

  async findAll(user: AuthUser, query: QueryLoansDto) {
    const { page, limit, status, userId } = query;
    const qb = this.baseQuery();
    if (!isStaff(user)) qb.andWhere('loan.user_id = :me', { me: user.id });
    else if (userId) qb.andWhere('loan.user_id = :userId', { userId });
    if (status) qb.andWhere('loan.status = :status', { status });

    const [rows, total] = await qb
      .orderBy('loan.createdAt', 'DESC')
      .addOrderBy('loan.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return paginate(rows, total, page, limit);
  }

  async findOne(id: number, user: AuthUser): Promise<Loan> {
    const loan = await this.baseQuery().where('loan.id = :id', { id }).getOne();
    if (!loan) throw new NotFoundException(`Loan #${id} not found`);
    if (!isStaff(user) && loan.userId !== user.id) {
      throw new ForbiddenException('You do not have access to this loan');
    }
    return loan;
  }

  /** Applicant edits a PENDING application; the payment is recalculated. */
  async update(id: number, dto: UpdateLoanDto, user: AuthUser): Promise<Loan> {
    const loan = await this.findOne(id, user);
    if (loan.userId !== user.id) {
      throw new ForbiddenException('Only the applicant can edit a loan application');
    }
    if (loan.status !== LoanStatus.PENDING) {
      throw new ConflictException(`Only PENDING applications can be edited (this loan is ${loan.status})`);
    }
    if (dto.disbursementAccountId) await this.assertUsableAccount(dto.disbursementAccountId, user);

    const principal = dto.principal ?? loan.principal;
    const termMonths = dto.termMonths ?? loan.termMonths;
    const interestRate = standardRateForTerm(termMonths);
    await this.loansRepository.update(id, {
      principal,
      termMonths,
      interestRate,
      purpose: dto.purpose ?? loan.purpose,
      disbursementAccountId: dto.disbursementAccountId ?? loan.disbursementAccountId,
      monthlyAmortization: monthlyAmortization(principal, interestRate, termMonths),
    });
    return this.findOne(id, user);
  }

  /** Loan officer approves or rejects a PENDING application. */
  async review(id: number, dto: ReviewLoanDto, reviewer: AuthUser): Promise<Loan> {
    const loan = await this.findOne(id, reviewer);
    if (loan.status !== LoanStatus.PENDING) {
      throw new ConflictException(`Loan #${id} was already reviewed (${loan.status})`);
    }

    const changes: Partial<Loan> = {
      status: dto.decision,
      decisionNote: dto.note,
      reviewedById: reviewer.id,
      reviewedAt: new Date(),
    };
    if (dto.decision === LoanStatus.APPROVED && dto.interestRate !== undefined) {
      changes.interestRate = dto.interestRate;
      changes.monthlyAmortization = monthlyAmortization(loan.principal, dto.interestRate, loan.termMonths);
    }
    await this.loansRepository.update(id, changes);
    return this.findOne(id, reviewer);
  }

  /**
   * Release an APPROVED loan: credit the principal to the borrower's account.
   * The balance update, the LOAN_DISBURSEMENT transaction and the loan status
   * change are committed together in ONE database transaction.
   */
  async disburse(id: number, staff: AuthUser): Promise<Loan> {
    await this.dataSource.transaction(async (manager) => {
      const loan = await manager.findOne(Loan, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!loan) throw new NotFoundException(`Loan #${id} not found`);
      if (loan.status !== LoanStatus.APPROVED) {
        throw new ConflictException(`Only APPROVED loans can be disbursed (this loan is ${loan.status})`);
      }

      const tx = await this.transactionsService.postLoanDisbursement(
        manager,
        loan.disbursementAccountId,
        loan.principal,
        loan.id,
        staff.id,
      );
      await manager.update(Loan, id, {
        status: LoanStatus.DISBURSED,
        disbursementTransactionId: tx.id,
        disbursedAt: new Date(),
      });
    });
    return this.findOne(id, staff);
  }

  /** Withdraw an application. Only PENDING (or, for staff, REJECTED) loans can be deleted. */
  async remove(id: number, user: AuthUser): Promise<void> {
    const loan = await this.findOne(id, user);
    const deletable = isStaff(user)
      ? [LoanStatus.PENDING, LoanStatus.REJECTED]
      : [LoanStatus.PENDING];
    if (!deletable.includes(loan.status)) {
      throw new ConflictException(`Loans with status ${loan.status} cannot be deleted`);
    }
    await this.loansRepository.delete(id);
  }

  private async assertUsableAccount(accountId: number, user: AuthUser): Promise<void> {
    const account = await this.accountsService.findOne(accountId, user);
    if (account.userId !== user.id) {
      throw new ForbiddenException('The disbursement account must be your own account');
    }
    if (account.status !== AccountStatus.ACTIVE) {
      throw new UnprocessableEntityException(`Disbursement account ${account.accountNumber} is ${account.status}`);
    }
  }
}
