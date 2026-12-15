import type { Movement, DayClosure } from '../generated/prisma/client';

export type Summary = Pick<DayClosure, 'cash' | 'credit' | 'sales' | 'purchases' | 'expenses' | 'net'>;

export function summarize(movements: Pick<Movement, 'type' | 'amount'>[]): Summary {
  const totals = { cash: 0n, credit: 0n, purchases: 0n, expenses: 0n };
  for (const movement of movements) {
    if (movement.type === 'cash') totals.cash += movement.amount;
    if (movement.type === 'credit') totals.credit += movement.amount;
    if (movement.type === 'purchase') totals.purchases += movement.amount;
    if (movement.type === 'expense') totals.expenses += movement.amount;
  }
  const sales = totals.cash + totals.credit;
  return { ...totals, sales, net: sales - totals.purchases - totals.expenses };
}

export function summaryDto({ cash, credit, sales, purchases, expenses, net }: Summary) {
  return {
    cash: String(cash), credit: String(credit), sales: String(sales), purchases: String(purchases),
    expenses: String(expenses), net: String(net), outcome: net > 0n ? 'profit' : net < 0n ? 'loss' : 'even',
  };
}
