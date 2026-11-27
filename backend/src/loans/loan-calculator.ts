/** Standard annual interest rate (percent) by loan term. */
export function standardRateForTerm(termMonths: number): number {
  if (termMonths <= 12) return 8.0;
  if (termMonths <= 36) return 10.0;
  return 12.0;
}

/**
 * Monthly amortization (fixed monthly payment) using the standard formula:
 *   M = P * r / (1 - (1 + r)^-n)
 * where P = principal, r = monthly rate (annual% / 12 / 100), n = number of months.
 */
export function monthlyAmortization(principal: number, annualRatePercent: number, termMonths: number): number {
  const r = annualRatePercent / 100 / 12;
  const payment = r === 0 ? principal / termMonths : (principal * r) / (1 - Math.pow(1 + r, -termMonths));
  return Math.round(payment * 100) / 100;
}
