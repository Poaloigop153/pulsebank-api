import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { FraudAlertStatus } from '../common/enums';
import { Transaction } from '../transactions/transaction.entity';
import { User } from '../users/user.entity';

/**
 * Created by the fraud engine when a withdrawal/transfer looks suspicious.
 * The related transaction is placed ON_HOLD until a fraud officer reviews this alert.
 */
@Entity('fraud_alerts')
export class FraudAlert {
  @PrimaryGeneratedColumn()
  id: number;

  /** FK -> transactions.id (one alert per transaction) */
  @Column({ name: 'transaction_id', unique: true })
  transactionId: number;

  @OneToOne(() => Transaction, (tx) => tx.fraudAlert, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Relation<Transaction>;

  /** Highest-scoring rule that fired, e.g. LARGE_AMOUNT */
  @Index()
  @Column({ name: 'rule_code', length: 40 })
  ruleCode: string;

  /** 0-100, the sum of the scores of every rule that fired */
  @Column({ name: 'risk_score', type: 'tinyint', unsigned: true })
  riskScore: number;

  /** Human-readable explanation of every rule that fired */
  @Column({ length: 500 })
  reason: string;

  @Index()
  @Column({ type: 'enum', enum: FraudAlertStatus, default: FraudAlertStatus.OPEN })
  status: FraudAlertStatus;

  /** FK -> users.id (the fraud officer who reviewed the alert) */
  @Column({ name: 'reviewed_by_id', type: 'int', nullable: true })
  reviewedById: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewed_by_id' })
  reviewedBy: Relation<User> | null;

  @Column({ name: 'review_note', type: 'varchar', length: 255, nullable: true })
  reviewNote: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
