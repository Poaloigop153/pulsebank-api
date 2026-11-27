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
  UpdateDateColumn,
} from 'typeorm';
import { Account } from '../accounts/account.entity';
import { TransactionStatus, TransactionType } from '../common/enums';
import { decimalTransformer } from '../common/utils/money';
import type { FraudAlert } from '../fraud/fraud-alert.entity';
import { User } from '../users/user.entity';

/**
 * One row per money movement.
 *  - DEPOSIT / LOAN_DISBURSEMENT: destination only
 *  - WITHDRAWAL: source only
 *  - TRANSFER: source and destination
 */
@Entity('transactions')
@Index(['sourceAccountId', 'createdAt'])
export class Transaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'reference_no', length: 30, unique: true })
  referenceNo: string;

  @Column({ type: 'enum', enum: TransactionType })
  type: TransactionType;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: decimalTransformer })
  amount: number;

  @Index()
  @Column({ type: 'enum', enum: TransactionStatus, default: TransactionStatus.COMPLETED })
  status: TransactionStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  /** Reason recorded when a transaction is reversed or fails */
  @Column({ type: 'varchar', length: 255, nullable: true })
  remarks: string | null;

  /** FK -> accounts.id (money leaves this account) */
  @Column({ name: 'source_account_id', type: 'int', nullable: true })
  sourceAccountId: number | null;

  @ManyToOne(() => Account, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'source_account_id' })
  sourceAccount: Account | null;

  /** FK -> accounts.id (money enters this account) */
  @Column({ name: 'destination_account_id', type: 'int', nullable: true })
  destinationAccountId: number | null;

  @ManyToOne(() => Account, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'destination_account_id' })
  destinationAccount: Account | null;

  /** FK -> users.id (who requested the transaction: customer or staff) */
  @Column({ name: 'initiated_by_id' })
  initiatedById: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'initiated_by_id' })
  initiatedBy: User;

  /** Present only when the fraud engine flagged this transaction */
  @OneToOne('FraudAlert', (alert: FraudAlert) => alert.transaction)
  fraudAlert?: Relation<FraudAlert> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
