function normalizeCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function renderInvoice(amount: number): string {
  return normalizeCurrency(amount);
}
