import Link from 'next/link';
import { BarChart3, Clock, TrendingDown, TrendingUp } from 'lucide-react';
import { Money, Panel, Table } from '../../../shared/components';
import { dateLabel } from '../../../shared/format';
import { outcomes, type Month } from '../ledger-model';
import { Metric, Status } from '../ledger-ui';

export function MonthlyReport({ month }: { month: Month }) {
  const results = (rows: Month['closed'], closed: boolean) => <Table headers={['اليوم', 'الحالة', 'صافي المبيعات', 'تكلفة اليوم', 'المصروفات', 'الربح أو الخسارة']}
    empty={closed ? 'لا توجد أيام مقفلة في هذا الشهر.' : 'لا توجد حركات بانتظار الإقفال.'}
    rows={rows.map(({ date, summary }) => ({ key: date, cells: [
      <Link className="text-link" href={'/?date=' + date}>{dateLabel(date)}</Link>, <Status closed={closed} />,
      <Money value={summary.sales} />, <Money value={summary.purchases} />, <Money value={summary.expenses} />,
      <span className={summary.outcome}><Money value={summary.net} /><small className="cell-note">{outcomes[summary.outcome]}</small></span>,
    ] }))} />;
  return <>
    <div className="metrics">
      <Metric label="صافي نتائج الأيام المقفلة" value={month.net} icon={<BarChart3 />} note={month.closed.length + ' يوم مقفل'} />
      <Metric label="أرباح الأيام الرابحة" value={month.profits} icon={<TrendingUp />} note="الأيام المقفلة" />
      <Metric label="خسائر الأيام الخاسرة" value={month.losses} icon={<TrendingDown />} color="rose" note="الأيام المقفلة" />
      <Metric label="نتيجة الأيام المفتوحة" value={month.provisional} icon={<Clock />} color="sand" note={month.open.length + ' يوم بانتظار الإقفال'} />
    </div>
    <Panel title="تفاصيل الأيام المقفلة">{results(month.closed, true)}</Panel>
    <Panel title="تفاصيل الأيام المفتوحة">{results(month.open, false)}</Panel>
  </>;
}
