import type { Prisma } from '../generated/prisma/client';
import { dateKey } from './ledger-date';

export const chronological = [{ date: 'asc' }, { number: 'asc' }] satisfies Prisma.MovementOrderByWithRelationInput[];
export const movementDetails = { party: true, receipts: true, applications: true } satisfies Prisma.MovementInclude;
export type DetailedMovement = Prisma.MovementGetPayload<{ include: typeof movementDetails }>;
export function openAmount(invoice: Pick<DetailedMovement, 'amount' | 'initialPaid' | 'receipts'>) {
  return invoice.receipts.reduce((due, receipt) => due - receipt.amount, invoice.amount - invoice.initialPaid);
}

export function movementDto(movement: DetailedMovement) {
  const invoice = movement.type === 'purchase' || movement.type === 'credit';
  return {
    number: movement.number, type: movement.type, date: dateKey(movement.date), party: movement.party,
    quantity: movement.quantity, rate: movement.rate?.toString() ?? null, amount: String(movement.amount),
    initialPaid: String(movement.initialPaid), balance: invoice ? String(openAmount(movement)) : null,
    dueDate: movement.dueDate ? dateKey(movement.dueDate) : null, label: movement.label, note: movement.note,
    method: movement.method,
    applications: movement.applications.map(({ invoiceNumber, amount }) => ({ invoiceNumber, amount: String(amount) })),
  };
}
