import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Account } from '../accounts/account.entity';
import { TransactionStatus, TransactionType } from '../common/enums';
import { Transaction } from '../transactions/transaction.entity';
import { FraudAlert } from './fraud-alert.entity';

/**
 * Fraud rules. Each rule that fires adds its score; any fired rule puts the
 * transaction ON HOLD for a fraud officer to review.
 */
export const FRAUD_RULES = {
  /** A single withdrawal/transfer of PHP 50,000 or more */
  LARGE_AMOUNT: { threshold: 50_000, score: 60 },
  /** More than 3 outgoing transactions from the same account within 10 minutes */
  HIGH_VELOCITY: { maxRecent: 3, windowMinutes: 10, score: 40 },
  /** Transfer above PHP 10,000 to an account opened less than 24 hours ago (mule account pattern) */
  NEW_DESTINATION_ACCOUNT: { maxAgeHours: 24, minAmount: 10_000, score: 40 },
} as const;

export type FraudRuleCode = keyof typeof FRAUD_RULES;

export interface FraudCheckInput {
  type: TransactionType.WITHDRAWAL | TransactionType.TRANSFER;
  amount: number;
  source: Account;
  destination?: Account;
}

export interface FraudEvaluation {
  flagged: boolean;
  riskScore: number;
  ruleCode: FraudRuleCode | null; // highest-scoring rule
  reasons: string[];
}

@Injectable()
export class FraudDetectionService {
  /** Runs every rule against the pending transaction. Uses the caller's DB transaction. */
  async evaluate(manager: EntityManager, input: FraudCheckInput): Promise<FraudEvaluation> {
    const fired: { code: FraudRuleCode; score: number; reason: string }[] = [];

    // Rule 1 - large amount
    const large = FRAUD_RULES.LARGE_AMOUNT;
    if (input.amount >= large.threshold) {
      fired.push({
        code: 'LARGE_AMOUNT',
        score: large.score,
        reason: `Amount ${input.amount.toFixed(2)} is at or above the PHP ${large.threshold.toLocaleString()} threshold`,
      });
    }

    // Rule 2 - velocity (many outgoing transactions in a short time)
    const velocity = FRAUD_RULES.HIGH_VELOCITY;
    const recent = await manager
      .createQueryBuilder(Transaction, 'tx')
      .where('tx.source_account_id = :id', { id: input.source.id })
      .andWhere('tx.type IN (:...types)', { types: [TransactionType.TRANSFER, TransactionType.WITHDRAWAL] })
      .andWhere('tx.status != :failed', { failed: TransactionStatus.FAILED })
      .andWhere(`tx.created_at >= NOW() - INTERVAL ${velocity.windowMinutes} MINUTE`)
      .getCount();
    if (recent >= velocity.maxRecent) {
      fired.push({
        code: 'HIGH_VELOCITY',
        score: velocity.score,
        reason: `${recent + 1} outgoing transactions within ${velocity.windowMinutes} minutes (limit ${velocity.maxRecent})`,
      });
    }

    // Rule 3 - transfer to a brand-new account
    const fresh = FRAUD_RULES.NEW_DESTINATION_ACCOUNT;
    if (input.destination && input.amount > fresh.minAmount) {
      const ageHours = (Date.now() - new Date(input.destination.createdAt).getTime()) / 3_600_000;
      if (ageHours < fresh.maxAgeHours) {
        fired.push({
          code: 'NEW_DESTINATION_ACCOUNT',
          score: fresh.score,
          reason: `Destination account was opened ${ageHours.toFixed(1)} hours ago and amount exceeds PHP ${fresh.minAmount.toLocaleString()}`,
        });
      }
    }

    if (fired.length === 0) return { flagged: false, riskScore: 0, ruleCode: null, reasons: [] };

    fired.sort((a, b) => b.score - a.score);
    return {
      flagged: true,
      riskScore: Math.min(100, fired.reduce((sum, r) => sum + r.score, 0)),
      ruleCode: fired[0].code,
      reasons: fired.map((r) => r.reason),
    };
  }

  createAlert(manager: EntityManager, transactionId: number, evaluation: FraudEvaluation): Promise<FraudAlert> {
    return manager.save(
      FraudAlert,
      manager.create(FraudAlert, {
        transactionId,
        ruleCode: evaluation.ruleCode!,
        riskScore: evaluation.riskScore,
        reason: evaluation.reasons.join('; ').slice(0, 500),
      }),
    );
  }
}
