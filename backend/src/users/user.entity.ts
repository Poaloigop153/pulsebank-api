import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Account } from '../accounts/account.entity';
import { Role } from '../common/enums';
import type { Loan } from '../loans/loan.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'full_name', length: 100 })
  fullName: string;

  @Column({ length: 120, unique: true })
  email: string;

  /** bcrypt hash - never selected by default, never returned by the API */
  @Column({ name: 'password_hash', length: 100, select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Column({ type: 'enum', enum: Role, default: Role.CUSTOMER })
  role: Role;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  /** One user owns many bank accounts */
  @OneToMany('Account', (account: Account) => account.owner)
  accounts: Account[];

  /** One user can apply for many loans */
  @OneToMany('Loan', (loan: Loan) => loan.applicant)
  loans: Loan[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
