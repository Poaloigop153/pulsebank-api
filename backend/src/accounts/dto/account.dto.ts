import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AccountStatus, AccountType } from '../../common/enums';

export class CreateAccountDto {
  /** @example "SAVINGS" */
  @IsEnum(AccountType)
  type: AccountType;

  /** @example "Emergency Fund" */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  nickname?: string;

  /** Staff only: open the account for this customer. Customers always open accounts for themselves. */
  @IsOptional()
  @IsInt()
  @Min(1)
  userId?: number;
}

/** PUT replaces all editable fields of an account. */
export class UpdateAccountDto {
  /** @example "CHECKING" */
  @IsEnum(AccountType)
  type: AccountType;

  /** @example "Bills Payment" */
  @IsString()
  @MaxLength(50)
  nickname: string;
}

export class UpdateAccountStatusDto {
  /** ACTIVE or FROZEN (use DELETE /accounts/:id to close) */
  @IsIn([AccountStatus.ACTIVE, AccountStatus.FROZEN])
  status: AccountStatus.ACTIVE | AccountStatus.FROZEN;

  /** @example "Customer reported lost phone" */
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  reason: string;
}

export class QueryAccountsDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @IsOptional()
  @IsEnum(AccountType)
  type?: AccountType;

  /** Staff only: filter by owner */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;
}
