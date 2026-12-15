import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { PartyRole, Prisma } from '../../generated/prisma/client';
import type { Action } from '../ledger-input';
import { chronological, movementDetails, movementDto, openAmount, type DetailedMovement } from '../ledger-movement';
import { summarize, summaryDto } from '../ledger-summary';

@Injectable()
export class RecordMovementService {
  constructor(private readonly db: PrismaService) {}

  async record(action: Action) {
    return this.db.$transaction(async tx => {
      // One ledger shares customer balances across days. Serialize its writes before reading either balances or closure state.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(61462103)`;
      const { date } = action;
      const day = await tx.businessDay.upsert({
        where: { date }, create: { date }, update: {}, include: { closure: true },
      });
      if (day.closure) throw new ConflictException('هذا اليوم مقفل. اختر يومًا مفتوحًا.');

      if (action.type === 'close') {
        if (action.expectedRevision !== day.revision) {
          throw new ConflictException('تغيّرت حركات اليوم. راجع الأرقام المحدثة قبل الإقفال.');
        }
        const movements = await tx.movement.findMany({ where: { date }, select: { type: true, amount: true } });
        const summary = summarize(movements);
        const closure = await tx.dayClosure.create({ data: { date, ...summary } });
        return { closedAt: closure.closedAt, summary: summaryDto(closure) };
      }

      const info = { date, note: action.note };
      let movement: DetailedMovement;
      switch (action.type) {
        case 'cash': {
          const payment = { amount: action.amount, initialPaid: action.amount };
          const previous = await tx.movement.findFirst({ where: { date, type: 'cash' }, include: movementDetails });
          if (previous?.amount === action.amount && previous.note === (action.note ?? null)) return movementDto(previous);
          movement = previous
            ? await tx.movement.update({ where: { number: previous.number }, data: { ...payment, note: action.note ?? null }, include: movementDetails })
            : await tx.movement.create({ data: { ...info, ...payment, type: 'cash', method: 'cash' }, include: movementDetails });
          break;
        }
        case 'credit':
        case 'purchase': {
          const role: PartyRole = action.type === 'credit' ? 'customer' : 'supplier';
          await this.partyFor(tx, action.partyId, role);
          if (action.dueDate && action.dueDate < date) throw new BadRequestException('تاريخ الاستحقاق يسبق تاريخ الحركة.');
          const credit = action.type === 'credit';
          const amount = credit ? (BigInt(action.quantity) * action.rate + 500n) / 1000n : action.amount;
          if (amount < 1n || amount > 100_000_000n) throw new BadRequestException('تحقق من إجمالي الحركة.');
          const initialPaid = credit ? 0n : action.payment ?? amount;
          if (initialPaid > amount) throw new BadRequestException('المبلغ المدفوع يتجاوز إجمالي الشراء.');
          movement = await tx.movement.create({
            data: {
              ...info, type: action.type, partyId: action.partyId, quantity: action.quantity,
              rate: credit ? action.rate : null, amount, initialPaid,
              method: !credit && initialPaid > 0n ? action.method : null, dueDate: action.dueDate,
            },
            include: movementDetails,
          });
          break;
        }
        case 'expense':
          movement = await tx.movement.create({
            data: { ...info, type: 'expense', label: action.label, amount: action.amount, initialPaid: action.amount, method: action.method },
            include: movementDetails,
          });
          break;
        case 'settlement':
          movement = await this.settle(tx, action);
          break;
      }
      await tx.businessDay.update({ where: { date }, data: { revision: { increment: 1 } } });
      return movementDto(movement);
    });
  }

  private async partyFor(tx: Prisma.TransactionClient, id: string, role?: PartyRole) {
    const party = await tx.party.findUnique({ where: { id } });
    if (!party || (role && party.role !== role)) {
      throw new BadRequestException(role === 'supplier' ? 'اختر المورد.' : role === 'customer' ? 'اختر العميل.' : 'اختر حسابًا صالحًا.');
    }
    return party;
  }

  private async settle(tx: Prisma.TransactionClient, action: Extract<Action, { type: 'settlement' }>) {
    const party = await this.partyFor(tx, action.partyId);
    const customer = party.role === 'customer';
    const invoices = await tx.movement.findMany({
      where: { partyId: party.id, type: customer ? 'credit' : 'purchase', date: { lte: action.date }, number: action.invoiceNumber },
      orderBy: chronological, include: { receipts: true },
    });
    let remaining = action.amount;
    const allocations = [];
    for (const invoice of invoices) {
      if (remaining === 0n) break;
      const balance = openAmount(invoice);
      if (balance <= 0n) continue;
      const amount = balance < remaining ? balance : remaining;
      allocations.push({ invoiceNumber: invoice.number, amount });
      remaining -= amount;
    }
    if (remaining > 0n) throw new BadRequestException('قيمة الدفعة تتجاوز الرصيد المتاح لتسديده.');
    return tx.movement.create({
      data: {
        type: customer ? 'collection' : 'supplierPayment', partyId: party.id, date: action.date,
        amount: action.amount, initialPaid: action.amount, note: action.note, method: action.method,
        applications: { createMany: { data: allocations } },
      },
      include: movementDetails,
    });
  }
}
