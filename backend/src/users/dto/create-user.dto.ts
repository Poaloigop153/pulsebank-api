import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Role } from '../../common/enums';

export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/;
export const PASSWORD_MESSAGE =
  'password must be 8-64 characters and contain an uppercase letter, a lowercase letter, a number and a special character';
export const PH_MOBILE_RULE = /^(\+639|09)\d{9}$/;
export const PH_MOBILE_MESSAGE = 'phone must be a valid PH mobile number (09XXXXXXXXX or +639XXXXXXXXX)';

/** Body for POST /auth/register - a customer signs up on their own. */
export class RegisterDto {
  /** @example "Ana Reyes" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName: string;

  /** @example "ana.reyes@pulsebank.test" */
  @IsEmail()
  @MaxLength(120)
  email: string;

  /** @example "Customer@1234" */
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;

  /** Philippine mobile number. @example "09181234567" */
  @IsOptional()
  @Matches(PH_MOBILE_RULE, { message: PH_MOBILE_MESSAGE })
  phone?: string;
}

/** Body for POST /users - staff/admin can create a user with any role. */
export class CreateUserDto extends RegisterDto {
  /** Defaults to CUSTOMER */
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
