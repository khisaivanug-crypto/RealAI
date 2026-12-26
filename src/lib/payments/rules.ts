export function paymentAmountMatches(actual: unknown, expected: number): boolean {
  const value = Number(actual);
  return Number.isFinite(value) &&
    Math.round(value * 100) === Math.round(expected * 100);
}

export function paymentCurrencyMatches(actual: unknown, expected: string): boolean {
  return typeof actual === "string" &&
    actual.trim().toUpperCase() === expected.trim().toUpperCase();
}

export function normalisePesapalStatusCode(value: unknown): -1 | 0 | 1 | 2 | 3 {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 3
    ? parsed as 0 | 1 | 2 | 3
    : -1;
}

export function isPesapalPendingPayment(statusCode: unknown, errorMessage: unknown): boolean {
  return Number(statusCode) === 0 &&
    typeof errorMessage === "string" &&
    errorMessage.trim().toLowerCase() === "pending payment";
}
