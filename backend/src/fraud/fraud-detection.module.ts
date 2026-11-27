import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FraudAlert } from './fraud-alert.entity';
import { FraudDetectionService } from './fraud-detection.service';

/** The rule engine. Used by TransactionsModule before money moves. */
@Module({
  imports: [TypeOrmModule.forFeature([FraudAlert])],
  providers: [FraudDetectionService],
  exports: [FraudDetectionService],
})
export class FraudDetectionModule {}
