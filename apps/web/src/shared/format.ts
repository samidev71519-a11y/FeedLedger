export type Money = string;
export const currencyName = 'ريال يمني';
export const currencySymbol = 'ر.ي';

export const dateLabel = (date: string) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
export const monthLabel = (month: string) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'));
const number = new Intl.NumberFormat('en');
export const quantityLabel = (quantity: number | null) => quantity === null ? '—' : number.format(quantity / 1000);

export function formatMoney(value: Money) {
  const amount = BigInt(value);
  const magnitude = amount < 0n ? -amount : amount;
  return (amount < 0n ? '−' : '') + number.format(magnitude / 100n) + '.' + String(magnitude % 100n).padStart(2, '0');
}

export function normalizeDecimalInput(value: string) {
  return value.trim().replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) & 15)).replace('٫', '.');
}

export function ungroupDecimalInput(value: string) {
  return normalizeDecimalInput(value).replace(/^[^.]*/, whole => whole.replace(/[,٬]/g, ''));
}

export function decimalInput(value: string, places: number) {
  const normalized = normalizeDecimalInput(value);
  if (!new RegExp('^\\d{1,8}(\\.\\d{1,' + places + '})?$').test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  return BigInt(whole + fraction.padEnd(places, '0'));
}
