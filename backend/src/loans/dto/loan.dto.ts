import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { LoanStatus } from '../../common/enums';

export const LOAN_LIMITS = { minPrincipal: 5_000, maxPrincipal: 1_000_000, minTerm: 6, maxTerm: 60 };

export class CreateLoanDto {
  /** Amount to borrow in PHP. @example 100000 */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(LOAN_LIMITS.minPrincipal)
  @Max(LOAN_LIMITS.maxPrincipal)
  principal: number;

  /** Repayment period in months (6-60). @example 24 */
  @IsInt()
  @Min(LOAN_LIMITS.minTerm)
  @Max(LOAN_LIMITS.maxTerm)
  termMonths: number;

  /** @example "Home renovation" */
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  purpose: string;

  /** Your account where the loan will be credited. @example 1 */
  @IsInt()
  @Min(1)
  disbursementAccountId: number;
}

/** Applicants may change any field while the loan is still PENDING. */
export class UpdateLoanDto extends PartialType(CreateLoanDto) {}

export class ReviewLoanDto {
  /** @example "APPROVED" */
  @IsIn([LoanStatus.APPROVED, LoanStatus.REJECTED])
  decision: LoanStatus.APPROVED | LoanStatus.REJECTED;

  /** @example "Good credit standing, stable income" */
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  note: string;

  /** Optional: override the standard annual rate (percent) when approving. @example 9.5 */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(36)
  interestRate?: number;
}

export class QueryLoansDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(LoanStatus)
  status?: LoanStatus;

  /** Staff only: filter by borrower */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;
}
