import { Injectable } from '@nestjs/common';
import { dateKey } from '../ledger-date';
import { summarize, summaryDto } from '../ledger-summary';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly db: PrismaService) {}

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

}
