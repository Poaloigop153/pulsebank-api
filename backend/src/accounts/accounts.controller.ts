import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { AccountsService } from './accounts.service';
import {
  CreateAccountDto,
  QueryAccountsDto,
  UpdateAccountDto,
  UpdateAccountStatusDto,
} from './dto/account.dto';

@ApiTags('Accounts')
@ApiBearerAuth()
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  /** Open a new bank account (customers: for themselves; staff: for any customer) */
  @Post()
  create(@Body() dto: CreateAccountDto, @CurrentUser() user: AuthUser) {
    return this.accountsService.create(dto, user);
  }

  /** List accounts (customers see only their own) */
  @Get()
  findAll(@Query() query: QueryAccountsDto, @CurrentUser() user: AuthUser) {
    return this.accountsService.findAll(user, query);
  }

  /** Get one account with its current balance */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.accountsService.findOne(id, user);
  }

  /** Replace the editable fields of an account (type and nickname) */
  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccountDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.accountsService.update(id, dto, user);
  }

  /** Freeze or re-activate an account. Staff/Admin only. */
  @Patch(':id/status')
  @Roles(Role.STAFF, Role.ADMIN)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.accountsService.updateStatus(id, dto, user);
  }

  /** Close an account (balance must be zero). History is kept for auditing. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  close(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.accountsService.close(id, user);
  }
}
