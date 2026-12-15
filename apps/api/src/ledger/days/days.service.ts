import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { dateKey, today } from '../ledger-date';
import { movementDetails, movementDto } from '../ledger-movement';
import { summarize, summaryDto } from '../ledger-summary';

const dayDetails = {
  closure: true,
  movements: { orderBy: { number: 'desc' }, include: movementDetails },
} satisfies Prisma.BusinessDayInclude;

@Injectable()
export class DaysService {
  constructor(private readonly db: PrismaService) {}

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

}
