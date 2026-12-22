/** "$48", "$2.50", "$1,250": cents only when there are any. */
export function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

/** Plain words between the two ends, because a dash is easy to misread next to a number. */
export const formatRange = (low: number, high: number, currency: string): string =>
  low === high ? formatMoney(low, currency) : `${formatMoney(low, currency)} to ${formatMoney(high, currency)}`;
