export const pages = {
  dashboard: { path: '/', title: 'لوحة اليوم' },
  activity: { path: '/activity', title: 'سجل الحركة' },
  reports: { path: '/reports', title: 'الأرباح والتقارير' },
  sales: { path: '/sales', title: 'المبيعات' },
  purchases: { path: '/purchases', title: 'المشتريات' },
  accounts: { path: '/accounts', title: 'العملاء والموردون' },
};

export type Page = keyof typeof pages;
export type Operation = 'purchase' | 'cash' | 'credit' | 'expense' | 'settlement' | 'close' | 'account';
export type Outcome = 'profit' | 'loss' | 'even';
export type Money = string;
export type Role = 'customer' | 'supplier';
export type Account = { id: string; name: string; role: Role; phone: string | null; balance: Money };
export type Summary = {
  cash: Money; credit: Money; sales: Money; purchases: Money; expenses: Money; net: Money; outcome: Outcome;
};
export type Movement = {
  number: number; type: 'purchase' | 'cash' | 'credit' | 'expense' | 'collection' | 'supplierPayment';
  date: string; party: Pick<Account, 'id' | 'name' | 'role'> | null; quantity: number | null; rate: Money | null;
  amount: Money; initialPaid: Money; balance: Money | null; dueDate: string | null; label: string | null;
  note: string | null; method: 'cash' | 'transfer' | 'card' | null;
  applications: { invoiceNumber: number; amount: Money }[];
};
export type Day = {
  date: string; today: string; revision: number; closedAt: string | null; summary: Summary; movements: Movement[];
  week: { date: string; closed?: boolean; summary?: Summary }[];
};
export type Statement = Account & { movements: (Movement & { change: Money; runningBalance: Money })[] };
export type Month = {
  closed: { date: string; summary: Summary }[]; open: { date: string; summary: Summary }[];
  profits: Money; losses: Money; net: Money; provisional: Money;
};

export const labels: Record<Movement['type'], string> = {
  purchase: 'شراء قضب', cash: 'بيع كاش', credit: 'بيع آجل', expense: 'مصروف', collection: 'تحصيل من عميل', supplierPayment: 'سداد لمورد',
};
export const outcomes: Record<Outcome, string> = { profit: 'ربح صافٍ', loss: 'خسارة صافية', even: 'تعادل' };
export const methods = { cash: 'نقدًا', transfer: 'تحويل', card: 'بطاقة' };
export const dateLabel = (date: string) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
export const monthLabel = (month: string) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'));
const number = new Intl.NumberFormat('en');
export const quantityLabel = (quantity: number | null) => quantity === null ? '—' : number.format(quantity / 1000);

export function formatMoney(value: Money) {
  const amount = BigInt(value);
  const magnitude = amount < 0n ? -amount : amount;
  return (amount < 0n ? '−' : '') + number.format(magnitude / 100n) + '.' + String(magnitude % 100n).padStart(2, '0');
}

export function decimalInput(value: string, places: number) {
  const normalized = value.trim().replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) & 15)).replace('٫', '.');
  if (!new RegExp('^\\d{1,8}(\\.\\d{1,' + places + '})?$').test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  return BigInt(whole + fraction.padEnd(places, '0'));
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api' + path, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new ApiError(response.status < 500 && data?.message ? data.message : 'تعذّر الاتصال بدفتر الأعلاف. حاول مجددًا.', response.status);
  }
  return data;
}
