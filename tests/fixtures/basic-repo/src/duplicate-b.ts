function normalizeMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function renderReceipt(amount: number): string {
  return normalizeMoney(amount);
}
