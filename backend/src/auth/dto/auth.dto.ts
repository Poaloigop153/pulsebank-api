import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { PASSWORD_MESSAGE, PASSWORD_RULE } from '../../users/dto/create-user.dto';

export class LoginDto {
  /** @example "juan.delacruz@pulsebank.test" */
  @IsEmail()
  @MaxLength(120)
  email: string;

  /** @example "Customer@1234" */
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  password: string;
}

export class ChangePasswordDto {
  /** @example "Customer@1234" */
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  /** @example "NewCustomer@5678" */
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
