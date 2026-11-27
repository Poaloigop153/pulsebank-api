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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { QueryFraudAlertsDto, ReviewFraudAlertDto } from './dto/fraud-alert.dto';
import { FraudAlertsService } from './fraud-alerts.service';

@ApiTags('Fraud Alerts')
@ApiBearerAuth()
@Roles(Role.STAFF, Role.ADMIN) // fraud officers and admins only
@Controller('fraud-alerts')
export class FraudAlertsController {
  constructor(private readonly fraudAlertsService: FraudAlertsService) {}

  /** List fraud alerts (filter by status / rule) */
  @Get()
  findAll(@Query() query: QueryFraudAlertsDto) {
    return this.fraudAlertsService.findAll(query);
  }

  /** Summary numbers for the fraud monitoring dashboard */
  @Get('stats')
  stats() {
    return this.fraudAlertsService.stats();
  }

  /** Get one alert with its transaction */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.fraudAlertsService.findOne(id);
  }

  /** Review an alert: CLEARED releases the held money, CONFIRMED blocks it and freezes the account */
  @Patch(':id/review')
  review(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewFraudAlertDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.fraudAlertsService.review(id, dto, user);
  }

  /** Delete a reviewed alert. Admin only. */
  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.fraudAlertsService.remove(id);
  }
}
