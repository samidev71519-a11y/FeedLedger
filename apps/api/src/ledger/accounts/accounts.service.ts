import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { chronological, movementDetails, movementDto, openAmount } from '../ledger-movement';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class AccountsService {
  constructor(private readonly db: PrismaService) {}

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

}
