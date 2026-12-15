import type { Money } from '../../shared/format';

export type Operation = 'purchase' | 'cash' | 'credit' | 'expense' | 'settlement' | 'close' | 'account';
export type Outcome = 'profit' | 'loss' | 'even';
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
