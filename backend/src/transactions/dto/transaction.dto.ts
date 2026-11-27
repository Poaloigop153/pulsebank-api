import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { TransactionStatus, TransactionType } from '../../common/enums';

export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 1_000_000;

class AmountDto {
  /** Amount in PHP, up to 2 decimal places. @example 5000 */
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(MIN_AMOUNT)
  @Max(MAX_AMOUNT)
  amount: number;

  /** @example "Allowance for November" */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

export class DepositDto extends AmountDto {
  /** @example 1 */
  @IsInt()
  @Min(1)
  accountId: number;
}

export class WithdrawDto extends AmountDto {
  /** @example 1 */
  @IsInt()
  @Min(1)
  accountId: number;
}

export class TransferDto extends AmountDto {
  /** Your account the money comes from. @example 1 */
  @IsInt()
  @Min(1)
  sourceAccountId: number;

  /** 12-digit account number of the recipient. @example "100100000003" */
  @Matches(/^\d{12}$/, { message: 'destinationAccountNumber must be a 12-digit account number' })
  destinationAccountNumber: string;
}

export class UpdateTransactionDto {
  /** Only the description (memo) of a transaction can be edited. @example "Rent - December" */
  @IsString()
  @MaxLength(255)
  description: string;
}

export class ReverseTransactionDto {
  /** @example "Duplicate deposit posted by teller" */
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  reason: string;
}

export class QueryTransactionsDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @IsOptional()
  @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  /** Only transactions involving this account */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  accountId?: number;

  /** ISO date, inclusive. @example "2026-11-01" */
  @IsOptional()
  @IsDateString()
  from?: string;

  /** ISO date, inclusive. @example "2026-11-30" */
  @IsOptional()
  @IsDateString()
  to?: string;
}

/** Query for GET /accounts/:id/transactions (account comes from the URL) */
export class AccountHistoryQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @IsOptional()
  @IsEnum(TransactionStatus)
  status?: TransactionStatus;
}
