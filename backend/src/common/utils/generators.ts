import { randomInt } from 'crypto';

/** 12-digit account number, e.g. 100148213907 */
export function generateAccountNumber(): string {
  return '1001' + randomInt(0, 100_000_000).toString().padStart(8, '0');
}

/** Transaction reference, e.g. TXN-20261127-4F9A2C1B */
export function generateReferenceNo(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const random = randomInt(0, 0xffffffff).toString(16).toUpperCase().padStart(8, '0');
  return `TXN-${date}-${random}`;
}
