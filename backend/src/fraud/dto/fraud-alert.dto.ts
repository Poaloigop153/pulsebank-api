import { IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { FraudAlertStatus } from '../../common/enums';
import { FRAUD_RULES, type FraudRuleCode } from '../fraud-detection.service';

export class ReviewFraudAlertDto {
  /** CLEARED = false alarm, release the money. CONFIRMED = real fraud, block it and freeze the account. */
  @IsIn([FraudAlertStatus.CLEARED, FraudAlertStatus.CONFIRMED])
  decision: FraudAlertStatus.CLEARED | FraudAlertStatus.CONFIRMED;

  /** @example "Customer confirmed the transfer via phone call" */
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  note: string;
}

export class QueryFraudAlertsDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(FraudAlertStatus)
  status?: FraudAlertStatus;

  @IsOptional()
  @IsIn(Object.keys(FRAUD_RULES))
  ruleCode?: FraudRuleCode;
}
