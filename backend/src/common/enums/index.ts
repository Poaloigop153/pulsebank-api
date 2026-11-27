/** Roles used for authorization (RolesGuard). */
export enum Role {
  CUSTOMER = 'CUSTOMER',
  STAFF = 'STAFF', // bank staff / fraud officer
  ADMIN = 'ADMIN',
}

export enum AccountType {
  SAVINGS = 'SAVINGS',
  CHECKING = 'CHECKING',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  FROZEN = 'FROZEN',
  CLOSED = 'CLOSED',
}

export enum TransactionType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  TRANSFER = 'TRANSFER',
  LOAN_DISBURSEMENT = 'LOAN_DISBURSEMENT',
}

export enum TransactionStatus {
  COMPLETED = 'COMPLETED',
  ON_HOLD = 'ON_HOLD', // flagged by the fraud engine, waiting for review
  REVERSED = 'REVERSED',
  FAILED = 'FAILED',
}

export enum LoanStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  DISBURSED = 'DISBURSED',
}

export enum FraudAlertStatus {
  OPEN = 'OPEN',
  CLEARED = 'CLEARED', // false alarm - transaction released
  CONFIRMED = 'CONFIRMED', // real fraud - transaction blocked, account frozen
}
