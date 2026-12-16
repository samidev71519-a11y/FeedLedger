import Link from 'next/link';
import { ArrowLeft, ShoppingBag, ShoppingCart, TrendingDown, TrendingUp, UsersRound, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Money, Panel } from '../../../shared/components';
import { currencyName, dateLabel, formatMoney } from '../../../shared/format';
import { outcomes, type Day } from '../ledger-model';
import { Metric, Status } from '../ledger-ui';
import { CreditTable, MovementList } from '../movements/movement-tables';

function ResultCard({ day }: { day: Day }) {
  const { summary, closedAt } = day;
  return <section className="result-card">
    <div className="result-title"><span className="metric-icon">{summary.outcome === 'loss' ? <TrendingDown /> : <TrendingUp />}</span>
      <div><h2>ربح أو خسارة اليوم</h2><small>{closedAt ? 'النتيجة النهائية عند الإقفال' : 'مبدئية حتى إقفال اليوم'}</small></div><Status closed={!!closedAt} />
    </div>
    <div className={'result-number ' + summary.outcome}><strong><Money value={summary.net} /></strong><span>{outcomes[summary.outcome]}</span></div>
    <dl className="result-breakdown">
      <div><dt>صافي المبيعات</dt><dd><Money value={summary.sales} /></dd></div>
      <div><dt>تكلفة اليوم</dt><dd><Money value={summary.purchases} /></dd></div>
      <div><dt>المصروفات</dt><dd><Money value={summary.expenses} /></dd></div>
    </dl>
  </section>;
}

function Week({ day, onSelect }: { day: Day; onSelect: (date: string) => void }) {
  const maximum = day.week.reduce((max, point) => Math.max(max, Math.abs(Number(point.summary?.net ?? 0))), 1);
  return <Panel title="نتائج آخر ٧ أيام" className="chart-panel" action={<Link className="text-link" href={'/reports?month=' + day.date.slice(0, 7)}>التقارير <ArrowLeft /></Link>}>
    <div className="chart" aria-label="نتائج آخر سبعة أيام">
      {day.week.map(point => {
        const value = Number(point.summary?.net ?? 0);
        const height = Math.max(2, Math.round(Math.abs(value) / maximum * 44));
        const label = dateLabel(point.date) + (point.summary
          ? ' · ' + outcomes[point.summary.outcome] + ' · ' + formatMoney(point.summary.net) + ' ' + currencyName + (point.closed ? ' · مقفل' : ' · مفتوح')
          : ' · لا توجد حركات');
        return <button key={point.date} onClick={() => onSelect(point.date)} aria-label={label} title={label} aria-pressed={point.date === day.date}>
          <span className="bar-area"><span className={'bar ' + (value < 0 ? 'loss' : value > 0 ? 'profit' : 'even') + (point.summary && !point.closed ? ' provisional' : '')}
            style={{ height }} /></span><bdi>{point.date.slice(-2)}</bdi>
        </button>;
      })}
    </div>
    <div className="legend"><span>ربح</span><span>خسارة</span><span>يوم مفتوح</span></div>
  </Panel>;
}

export function Dashboard({ day, actions, onSelect, onAccount }: {
  day: Day; actions?: ReactNode; onSelect: (date: string) => void; onAccount: (id: string) => void;
}) {
  return <>
    {actions}
    <div className="metrics">
      <Metric label="مبيعات الكاش" value={day.summary.cash} icon={<ShoppingCart />} note="إجمالي البيع الكاش لليوم" />
      <Metric label="المبيعات الآجلة" value={day.summary.credit} icon={<UsersRound />} color="sand" note="إجمالي المسجّل على العملاء" />
      <Metric label="مشتريات القضب" value={day.summary.purchases} icon={<ShoppingBag />} color="amber" note="تكلفة مشتريات اليوم كاملة" />
      <Metric label="المصروفات" value={day.summary.expenses} icon={<Wallet />} color="rose" note="المصروفات المسجّلة اليوم" />
    </div>
    <div className="dashboard-grid"><ResultCard day={day} /><Week day={day} onSelect={onSelect} /></div>
    <div className="dashboard-grid lower">
      <Panel title="آخر حركات اليوم" action={<Link className="text-link" href={'/activity?date=' + day.date}>عرض الكل <ArrowLeft /></Link>}>
        <MovementList records={day.movements.slice(0, 5)} compact />
      </Panel>
      <Panel title="المبيعات الآجلة اليوم"><CreditTable day={day} onAccount={onAccount} /></Panel>
    </div>
  </>;
}
