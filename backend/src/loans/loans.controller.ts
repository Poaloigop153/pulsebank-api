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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateLoanDto, QueryLoansDto, ReviewLoanDto, UpdateLoanDto } from './dto/loan.dto';
import { LoansService } from './loans.service';

@ApiTags('Loans')
@ApiBearerAuth()
@Controller('loans')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  /** Apply for a loan. Customers only. */
  @Post()
  @Roles(Role.CUSTOMER)
  create(@Body() dto: CreateLoanDto, @CurrentUser() user: AuthUser) {
    return this.loansService.create(dto, user);
  }

  /** List loans (customers see only their own) */
  @Get()
  findAll(@Query() query: QueryLoansDto, @CurrentUser() user: AuthUser) {
    return this.loansService.findAll(user, query);
  }

  /** Get one loan */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.loansService.findOne(id, user);
  }

  /** Edit a PENDING loan application (applicant only) */
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLoanDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.loansService.update(id, dto, user);
  }

  /** Approve or reject a loan. Staff/Admin only. */
  @Patch(':id/review')
  @Roles(Role.STAFF, Role.ADMIN)
  review(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewLoanDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.loansService.review(id, dto, user);
  }

  /** Credit an approved loan to the borrower's account. Staff/Admin only. */
  @Post(':id/disburse')
  @Roles(Role.STAFF, Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  disburse(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.loansService.disburse(id, user);
  }

  /** Withdraw / delete a loan application that has not been approved */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.loansService.remove(id, user);
  }
}
