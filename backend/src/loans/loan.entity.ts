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
import { LoanStatus } from '../common/enums';
import { decimalTransformer } from '../common/utils/money';
import { Transaction } from '../transactions/transaction.entity';
import { User } from '../users/user.entity';

/** Lifecycle: PENDING -> APPROVED -> DISBURSED, or PENDING -> REJECTED */
@Entity('loans')
export class Loan {
  @PrimaryGeneratedColumn()
  id: number;

  /** FK -> users.id (the borrower) */
  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, (user) => user.loans, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  applicant: Relation<User>;

  /** FK -> accounts.id (where the money will be credited) */
  @Column({ name: 'disbursement_account_id' })
  disbursementAccountId: number;

  @ManyToOne(() => Account, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'disbursement_account_id' })
  disbursementAccount: Relation<Account>;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: decimalTransformer })
  principal: number;

  /** Annual interest rate in percent, e.g. 10.00 */
  @Column({ name: 'interest_rate', type: 'decimal', precision: 5, scale: 2, transformer: decimalTransformer })
  interestRate: number;

  @Column({ name: 'term_months', type: 'smallint', unsigned: true })
  termMonths: number;

  /** Agreed monthly payment, stored as a snapshot of the loan terms at approval time */
  @Column({ name: 'monthly_amortization', type: 'decimal', precision: 15, scale: 2, transformer: decimalTransformer })
  monthlyAmortization: number;

  @Column({ length: 255 })
  purpose: string;

  @Index()
  @Column({ type: 'enum', enum: LoanStatus, default: LoanStatus.PENDING })
  status: LoanStatus;

  /** FK -> users.id (loan officer who approved/rejected) */
  @Column({ name: 'reviewed_by_id', type: 'int', nullable: true })
  reviewedById: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewed_by_id' })
  reviewedBy: Relation<User> | null;

  @Column({ name: 'decision_note', type: 'varchar', length: 255, nullable: true })
  decisionNote: string | null;

  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  /** FK -> transactions.id (the LOAN_DISBURSEMENT transaction) */
  @Column({ name: 'disbursement_transaction_id', type: 'int', nullable: true, unique: true })
  disbursementTransactionId: number | null;

  @OneToOne(() => Transaction, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'disbursement_transaction_id' })
  disbursementTransaction: Relation<Transaction> | null;

  @Column({ name: 'disbursed_at', type: 'datetime', nullable: true })
  disbursedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
