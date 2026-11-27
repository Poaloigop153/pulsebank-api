import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import { paginate } from '../common/dto/pagination-query.dto';
import { FraudAlertStatus, TransactionStatus } from '../common/enums';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { Transaction } from '../transactions/transaction.entity';
import { TransactionsService } from '../transactions/transactions.service';
import { QueryFraudAlertsDto, ReviewFraudAlertDto } from './dto/fraud-alert.dto';
import { FraudAlert } from './fraud-alert.entity';

@Injectable()
export class FraudAlertsService {
  constructor(
    @InjectRepository(FraudAlert)
    private readonly alertsRepository: Repository<FraudAlert>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly transactionsService: TransactionsService,
  ) {}

  private baseQuery(): SelectQueryBuilder<FraudAlert> {
    return this.alertsRepository
      .createQueryBuilder('alert')
      .leftJoinAndSelect('alert.transaction', 'tx')
      .leftJoin('tx.sourceAccount', 'src')
      .addSelect(['src.id', 'src.accountNumber', 'src.status'])
      .leftJoin('tx.destinationAccount', 'dst')
      .addSelect(['dst.id', 'dst.accountNumber', 'dst.status'])
      .leftJoin('alert.reviewedBy', 'reviewer')
      .addSelect(['reviewer.id', 'reviewer.fullName']);
  }

  async findAll(query: QueryFraudAlertsDto) {
    const { page, limit, status, ruleCode } = query;
    const qb = this.baseQuery();
    if (status) qb.andWhere('alert.status = :status', { status });
    if (ruleCode) qb.andWhere('alert.rule_code = :ruleCode', { ruleCode });

    const [rows, total] = await qb
      .orderBy('alert.createdAt', 'DESC')
      .addOrderBy('alert.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return paginate(rows, total, page, limit);
  }

  async findOne(id: number): Promise<FraudAlert> {
    const alert = await this.baseQuery().where('alert.id = :id', { id }).getOne();
    if (!alert) throw new NotFoundException(`Fraud alert #${id} not found`);
    return alert;
  }

  /** Dashboard numbers for fraud officers. */
  async stats() {
    const byStatus = await this.alertsRepository
      .createQueryBuilder('alert')
      .select('alert.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('alert.status')
      .getRawMany<{ status: FraudAlertStatus; count: string }>();

    const byRule = await this.alertsRepository
      .createQueryBuilder('alert')
      .select('alert.rule_code', 'ruleCode')
      .addSelect('COUNT(*)', 'count')
      .addSelect('ROUND(AVG(alert.risk_score))', 'averageRiskScore')
      .groupBy('alert.rule_code')
      .getRawMany<{ ruleCode: string; count: string; averageRiskScore: string }>();

    const held = await this.dataSource
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(tx.amount), 0)', 'amount')
      .where('tx.status = :status', { status: TransactionStatus.ON_HOLD })
      .getRawOne<{ count: string; amount: string }>();

    const statusCounts = Object.fromEntries(Object.values(FraudAlertStatus).map((s) => [s, 0])) as Record<
      FraudAlertStatus,
      number
    >;
    byStatus.forEach((row) => (statusCounts[row.status] = Number(row.count)));

    return {
      totalAlerts: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      byStatus: statusCounts,
      byRule: byRule.map((r) => ({
        ruleCode: r.ruleCode,
        count: Number(r.count),
        averageRiskScore: Number(r.averageRiskScore),
      })),
      transactionsOnHold: Number(held?.count ?? 0),
      amountOnHold: Number(held?.amount ?? 0),
    };
  }

  /**
   * Fraud officer decision. Runs in ONE database transaction so the alert,
   * the held transaction and the account balances always change together.
   */
  async review(id: number, dto: ReviewFraudAlertDto, reviewer: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const alert = await manager.findOne(FraudAlert, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!alert) throw new NotFoundException(`Fraud alert #${id} not found`);
      if (alert.status !== FraudAlertStatus.OPEN) {
        throw new ConflictException(`Fraud alert #${id} was already reviewed (${alert.status})`);
      }

      const approve = dto.decision === FraudAlertStatus.CLEARED;
      await this.transactionsService.resolveHeld(manager, alert.transactionId, approve);

      await manager.update(FraudAlert, id, {
        status: dto.decision,
        reviewNote: dto.note,
        reviewedById: reviewer.id,
        reviewedAt: new Date(),
      });
    });
    return this.findOne(id);
  }

  /** Admin housekeeping: remove a reviewed alert. Open alerts must be reviewed first. */
  async remove(id: number): Promise<void> {
    const alert = await this.findOne(id);
    if (alert.status === FraudAlertStatus.OPEN) {
      throw new ConflictException('Open alerts must be reviewed before they can be deleted');
    }
    await this.alertsRepository.delete(id);
  }
}
