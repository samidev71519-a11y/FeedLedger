import type { Operation } from '../ledger-model';

export const titles: Record<Operation, string> = {
  account: 'إضافة عميل أو مورد', purchase: 'شراء قضب', credit: 'بيع آجل', cash: 'تسجيل إجمالي الكاش',
  expense: 'تسجيل مصروف', settlement: 'تحصيل أو سداد', close: 'إقفال اليوم',
};
