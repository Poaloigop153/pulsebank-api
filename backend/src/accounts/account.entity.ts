import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountStatus, AccountType } from '../common/enums';
import { decimalTransformer } from '../common/utils/money';
import { User } from '../users/user.entity';

@Entity('accounts')
export class Account {
  @PrimaryGeneratedColumn()
  id: number;

  /** 12-digit public account number used for transfers */
  @Column({ name: 'account_number', type: 'char', length: 12, unique: true })
  accountNumber: string;

  /** Optional label chosen by the customer, e.g. "Emergency Fund" */
  @Column({ type: 'varchar', length: 50, nullable: true })
  nickname: string | null;

  @Column({ type: 'enum', enum: AccountType, default: AccountType.SAVINGS })
  type: AccountType;

  /** DECIMAL(15,2) - exact money storage, never FLOAT */
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0, transformer: decimalTransformer })
  balance: number;

  @Column({ type: 'char', length: 3, default: 'PHP' })
  currency: string;

  @Index()
  @Column({ type: 'enum', enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  /** Why the account was frozen/closed (audit trail) */
  @Column({ name: 'status_reason', type: 'varchar', length: 255, nullable: true })
  statusReason: string | null;

  /** FK -> users.id (many accounts belong to one user) */
  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, (user) => user.accounts, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  owner: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
