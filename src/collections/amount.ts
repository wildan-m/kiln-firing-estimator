/**
 * Reads a number the way a person types it: "$1,250.00", "1.250,50 EUR", "1 250", "15%" and "2,5".
 * Returns null when the text holds no number, or more than one.
 */
export function parseAmount(raw: string): number | null {
  const [token, second] = raw.match(/(?:\d|[.,](?=\d))[\d.,]*(?:[ '\u00a0]\d{3}(?!\d)[\d.,]*)*/g) ?? [];
  if (!token || second) return null;

  let digits = token.replace(/[ '\u00a0]/g, '').replace(/[.,]$/, '');
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(digits)) digits = digits.replaceAll(',', '');
  else if (/^\d{1,3}(\.\d{3}){2,}$/.test(digits)) digits = digits.replaceAll('.', '');
  else if (digits.lastIndexOf(',') > digits.lastIndexOf('.')) digits = digits.replaceAll('.', '').replace(',', '.');

  const value = Number(digits);
  if (Number.isNaN(value)) return null;
  return /-\s*[^\w\s]?\s*[.,]?\d/.test(raw) ? -value : value;
}
