import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { FraudDetectionModule } from '../fraud/fraud-detection.module';
import { Transaction } from './transaction.entity';
import { AccountTransactionsController, TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';

@Module({
  imports: [TypeOrmModule.forFeature([Transaction]), AccountsModule, FraudDetectionModule],
  controllers: [TransactionsController, AccountTransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
