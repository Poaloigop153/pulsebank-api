import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import {
  AccountHistoryQueryDto,
  DepositDto,
  QueryTransactionsDto,
  ReverseTransactionDto,
  TransferDto,
  UpdateTransactionDto,
  WithdrawDto,
} from './dto/transaction.dto';
import { TransactionsService } from './transactions.service';

@ApiTags('Transactions')
@ApiBearerAuth()
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  /** Deposit money into an account */
  @Post('deposit')
  deposit(@Body() dto: DepositDto, @CurrentUser() user: AuthUser) {
    return this.transactionsService.deposit(dto, user);
  }

  /** Withdraw money from an account */
  @Post('withdraw')
  withdraw(@Body() dto: WithdrawDto, @CurrentUser() user: AuthUser) {
    return this.transactionsService.withdraw(dto, user);
  }

  /** Transfer money to another account by account number */
  @Post('transfer')
  transfer(@Body() dto: TransferDto, @CurrentUser() user: AuthUser) {
    return this.transactionsService.transfer(dto, user);
  }

  /** List transactions with filters (customers see only their own) */
  @Get()
  findAll(@Query() query: QueryTransactionsDto, @CurrentUser() user: AuthUser) {
    return this.transactionsService.findAll(user, query);
  }

  /** Get one transaction */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.transactionsService.findOne(id, user);
  }

  /** Edit the description (memo) of a transaction */
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTransactionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactionsService.updateDescription(id, dto, user);
  }

  /** Reverse a completed transaction. Staff/Admin only. */
  @Post(':id/reverse')
  @Roles(Role.STAFF, Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  reverse(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReverseTransactionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactionsService.reverse(id, dto, user);
  }
}

/** Nested resource: the statement of one account. */
@ApiTags('Accounts')
@ApiBearerAuth()
@Controller('accounts')
export class AccountTransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  /** Transaction history (statement) of one account */
  @Get(':id/transactions')
  findByAccount(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: AccountHistoryQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactionsService.findByAccount(id, user, query);
  }
}
