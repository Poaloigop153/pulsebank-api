import { OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

/** All fields optional. Passwords are changed through /auth/change-password instead. */
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'] as const)) {
  /** Set to false to block this user from logging in */
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
