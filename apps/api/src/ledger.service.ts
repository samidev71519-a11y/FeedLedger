import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Database } from './database';
import { dateKey, today, type Action } from './ledger-input';
import { summarize, summaryDto } from './summary';
import type { PartyRole, Prisma } from './generated/prisma/client';

const chronological = [{ date: 'asc' }, { number: 'asc' }] satisfies Prisma.MovementOrderByWithRelationInput[];
const movementDetails = { party: true, receipts: true, applications: true } satisfies Prisma.MovementInclude;
type DetailedMovement = Prisma.MovementGetPayload<{ include: typeof movementDetails }>;
const dayDetails = {
  closure: true,
  movements: { orderBy: { number: 'desc' }, include: movementDetails },
} satisfies Prisma.BusinessDayInclude;

function openAmount(invoice: Pick<DetailedMovement, 'amount' | 'initialPaid' | 'receipts'>) {
  return invoice.receipts.reduce((due, receipt) => due - receipt.amount, invoice.amount - invoice.initialPaid);
}

function movementDto(movement: DetailedMovement) {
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

@Injectable()
export class LedgerService {
  constructor(private readonly db: Database) {}

  async addParty(party: Prisma.PartyCreateInput) {
    try {
      return await this.db.party.create({ data: party });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('اسم الحساب مستخدم بالفعل لهذا النوع.');
      throw error;
    }
  }

  async accounts() {
    const [parties] = await this.db.$transaction([this.db.party.findMany({
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      include: {
        movements: { where: { type: { in: ['credit', 'purchase'] } }, include: { receipts: true } },
      },
    })], { isolationLevel: 'RepeatableRead' });
    return parties.map(({ movements, ...party }) => ({
      ...party, balance: String(movements.reduce((sum, invoice) => sum + openAmount(invoice), 0n)),
    }));
  }

  async statement(id: string) {
    const [party] = await this.db.$transaction([this.db.party.findUnique({
      where: { id }, include: { movements: { orderBy: chronological, include: movementDetails } },
    })], { isolationLevel: 'RepeatableRead' });
    if (!party) throw new NotFoundException('الحساب غير موجود.');
    let balance = 0n;
    const movements = party.movements.map(movement => {
      const change = movement.type === 'credit' || movement.type === 'purchase'
        ? movement.amount - movement.initialPaid : -movement.amount;
      balance += change;
      return { ...movementDto(movement), change: String(change), runningBalance: String(balance) };
    });
    const { movements: _movements, ...account } = party;
    return { ...account, balance: String(balance), movements };
  }

  async day(date: Date) {
    const start = new Date(date);
    start.setUTCDate(start.getUTCDate() - 6);
    const [days] = await this.db.$transaction([this.db.businessDay.findMany({
      where: { date: { gte: start, lte: date } }, orderBy: { date: 'asc' }, include: dayDetails,
    })], { isolationLevel: 'RepeatableRead' });
    const views = new Map(days.map(day => [
      dateKey(day.date), { closed: Boolean(day.closure), summary: summaryDto(day.closure ?? summarize(day.movements)) },
    ]));
    const selected = days.find(day => day.date.getTime() === date.getTime());
    const week = Array.from({ length: 7 }, (_, index) => {
      const key = new Date(date);
      key.setUTCDate(key.getUTCDate() - index);
      const label = dateKey(key);
      return { date: label, ...views.get(label) };
    });
    return {
      date: dateKey(date), today: today(), revision: selected?.revision ?? 0,
      closedAt: selected?.closure?.closedAt ?? null, summary: views.get(dateKey(date))?.summary ?? summaryDto(summarize([])),
      movements: selected?.movements.map(movementDto) ?? [], week,
    };
  }

  async month(month: string) {
    const start = new Date(month + '-01T00:00:00Z');
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    const [days] = await this.db.$transaction([this.db.businessDay.findMany({
      where: { date: { gte: start, lt: end } }, orderBy: { date: 'desc' },
      include: { closure: true, movements: { select: { type: true, amount: true } } },
    })], { isolationLevel: 'RepeatableRead' });
    let profits = 0n;
    let losses = 0n;
    let provisional = 0n;
    const closed = [];
    const open = [];
    for (const day of days) {
      const summary = day.closure ?? summarize(day.movements);
      const row = { date: dateKey(day.date), summary: summaryDto(summary) };
      if (!day.closure) {
        provisional += summary.net;
        open.push(row);
        continue;
      }
      if (summary.net > 0n) profits += summary.net;
      if (summary.net < 0n) losses -= summary.net;
      closed.push(row);
    }
    return {
      closed, open, profits: String(profits), losses: String(losses),
      net: String(profits - losses), provisional: String(provisional),
    };
  }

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
