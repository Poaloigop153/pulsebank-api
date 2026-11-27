import { ValueTransformer } from 'typeorm';

/**
 * MySQL returns DECIMAL columns as strings (to avoid precision loss).
 * This transformer converts them to JavaScript numbers when reading.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? value : parseFloat(value)),
};

/**
 * Money arithmetic is done in whole centavos (integers) to avoid
 * floating-point errors such as 0.1 + 0.2 = 0.30000000000000004.
 */
export const toCents = (amount: number): number => Math.round(amount * 100);
export const fromCents = (cents: number): number => cents / 100;
export const addMoney = (a: number, b: number): number => fromCents(toCents(a) + toCents(b));
export const subtractMoney = (a: number, b: number): number => fromCents(toCents(a) - toCents(b));
