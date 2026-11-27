import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionsModule } from '../transactions/transactions.module';
import { FraudAlert } from './fraud-alert.entity';
import { FraudAlertsController } from './fraud-alerts.controller';
import { FraudAlertsService } from './fraud-alerts.service';

/** Fraud officer workflow: list, inspect and review alerts. */
@Module({
  imports: [TypeOrmModule.forFeature([FraudAlert]), TransactionsModule],
  controllers: [FraudAlertsController],
  providers: [FraudAlertsService],
})
export class FraudAlertsModule {}
