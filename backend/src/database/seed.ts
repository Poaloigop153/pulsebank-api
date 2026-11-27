/**
 * Demo data loader:  npm run seed
 *
 * WARNING: drops and recreates every PulseBank table, then inserts sample data.
 * Use it only on a local development database.
 */
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { Account } from '../accounts/account.entity';
import { AppModule } from '../app.module';
import {
  AccountStatus,
  AccountType,
  FraudAlertStatus,
  LoanStatus,
  Role,
  TransactionStatus,
  TransactionType,
} from '../common/enums';
import { FraudAlert } from '../fraud/fraud-alert.entity';
import { monthlyAmortization, standardRateForTerm } from '../loans/loan-calculator';
import { Loan } from '../loans/loan.entity';
import { Transaction } from '../transactions/transaction.entity';
import { User } from '../users/user.entity';
import { BCRYPT_SALT_ROUNDS } from '../users/users.service';

const logger = new Logger('Seed');
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database');
  }

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const dataSource = app.get(DataSource);

  logger.warn(`Dropping and recreating all tables in database "${dataSource.options.database}"...`);
  await dataSource.synchronize(true);

  const users = dataSource.getRepository(User);
  const accounts = dataSource.getRepository(Account);
  const transactions = dataSource.getRepository(Transaction);
  const alerts = dataSource.getRepository(FraudAlert);
  const loans = dataSource.getRepository(Loan);
  const hash = (password: string) => bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  // ---- Users ---------------------------------------------------------------
  const [admin, officer, juan, maria] = await users.save([
    users.create({
      fullName: 'System Administrator',
      email: 'admin@pulsebank.test',
      passwordHash: await hash('Admin@1234'),
      role: Role.ADMIN,
      phone: null,
    }),
    users.create({
      fullName: 'Carlo Mendoza',
      email: 'officer@pulsebank.test',
      passwordHash: await hash('Officer@1234'),
      role: Role.STAFF,
      phone: '09170000001',
    }),
    users.create({
      fullName: 'Juan Dela Cruz',
      email: 'juan.delacruz@pulsebank.test',
      passwordHash: await hash('Customer@1234'),
      role: Role.CUSTOMER,
      phone: '09171234567',
    }),
    users.create({
      fullName: 'Maria Santos',
      email: 'maria.santos@pulsebank.test',
      passwordHash: await hash('Customer@1234'),
      role: Role.CUSTOMER,
      phone: '09181234567',
    }),
  ]);

  // ---- Accounts (fixed numbers so the Postman collection is predictable) ---
  const [juanSavings, juanChecking, mariaSavings] = await accounts.save([
    accounts.create({
      accountNumber: '100100000001',
      nickname: 'Main Savings',
      type: AccountType.SAVINGS,
      balance: 125_000,
      userId: juan.id,
      status: AccountStatus.ACTIVE,
    }),
    accounts.create({
      accountNumber: '100100000002',
      nickname: 'Bills',
      type: AccountType.CHECKING,
      balance: 15_000,
      userId: juan.id,
      status: AccountStatus.ACTIVE,
    }),
    accounts.create({
      accountNumber: '100100000003',
      nickname: null,
      type: AccountType.SAVINGS,
      balance: 80_000,
      userId: maria.id,
      status: AccountStatus.ACTIVE,
    }),
  ]);

  // ---- Transaction history that matches the balances above -----------------
  const history: { data: Partial<Transaction>; at: Date }[] = [
    {
      at: daysAgo(60),
      data: {
        referenceNo: 'TXN-SEED-0001',
        type: TransactionType.DEPOSIT,
        amount: 127_500,
        destinationAccountId: juanSavings.id,
        description: 'Initial deposit',
        initiatedById: officer.id,
        status: TransactionStatus.COMPLETED,
      },
    },
    {
      at: daysAgo(60),
      data: {
        referenceNo: 'TXN-SEED-0002',
        type: TransactionType.DEPOSIT,
        amount: 15_000,
        destinationAccountId: juanChecking.id,
        description: 'Initial deposit',
        initiatedById: officer.id,
        status: TransactionStatus.COMPLETED,
      },
    },
    {
      at: daysAgo(59),
      data: {
        referenceNo: 'TXN-SEED-0003',
        type: TransactionType.DEPOSIT,
        amount: 77_500,
        destinationAccountId: mariaSavings.id,
        description: 'Initial deposit',
        initiatedById: officer.id,
        status: TransactionStatus.COMPLETED,
      },
    },
    {
      at: daysAgo(30),
      data: {
        referenceNo: 'TXN-SEED-0004',
        type: TransactionType.TRANSFER,
        amount: 2_500,
        sourceAccountId: juanSavings.id,
        destinationAccountId: mariaSavings.id,
        description: 'Dinner share',
        initiatedById: juan.id,
        status: TransactionStatus.COMPLETED,
      },
    },
    {
      // Flagged by the fraud engine - waiting for the officer (no money moved)
      at: daysAgo(1),
      data: {
        referenceNo: 'TXN-SEED-0005',
        type: TransactionType.TRANSFER,
        amount: 55_000,
        sourceAccountId: mariaSavings.id,
        destinationAccountId: juanSavings.id,
        description: 'Payment for motorcycle',
        remarks: 'On hold pending fraud review',
        initiatedById: maria.id,
        status: TransactionStatus.ON_HOLD,
      },
    },
  ];
  const savedTx: Transaction[] = [];
  for (const { data, at } of history) {
    const tx = await transactions.save(transactions.create(data));
    await transactions.update(tx.id, { createdAt: at, updatedAt: at });
    savedTx.push(tx);
  }

  await alerts.save(
    alerts.create({
      transactionId: savedTx[4].id,
      ruleCode: 'LARGE_AMOUNT',
      riskScore: 60,
      reason: 'Amount 55000.00 is at or above the PHP 50,000 threshold',
      status: FraudAlertStatus.OPEN,
    }),
  );

  // ---- A pending loan application ------------------------------------------
  const rate = standardRateForTerm(24);
  await loans.save(
    loans.create({
      userId: juan.id,
      disbursementAccountId: juanSavings.id,
      principal: 100_000,
      termMonths: 24,
      interestRate: rate,
      monthlyAmortization: monthlyAmortization(100_000, rate, 24),
      purpose: 'Home renovation',
      status: LoanStatus.PENDING,
    }),
  );

  // Accounts were "opened" 90 days ago (so the new-account fraud rule does not fire on them)
  await dataSource.query('UPDATE accounts SET created_at = ?, updated_at = ?', [daysAgo(90), daysAgo(90)]);
  await dataSource.query('UPDATE users SET created_at = ?, updated_at = ?', [daysAgo(95), daysAgo(95)]);
  await dataSource.query('UPDATE fraud_alerts SET created_at = ?', [daysAgo(1)]);
  await dataSource.query('UPDATE loans SET created_at = ?, updated_at = ?', [daysAgo(3), daysAgo(3)]);

  logger.log('Seed complete. Demo logins (development only):');
  console.table([
    { role: admin.role, email: admin.email, password: 'Admin@1234' },
    { role: officer.role, email: officer.email, password: 'Officer@1234' },
    { role: juan.role, email: juan.email, password: 'Customer@1234' },
    { role: maria.role, email: maria.email, password: 'Customer@1234' },
  ]);
  await app.close();
}

seed().catch((err) => {
  logger.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
