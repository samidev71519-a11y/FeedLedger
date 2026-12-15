import { UsersRound, Wallet } from 'lucide-react';
import { Money, Panel } from '../../../shared/components';
import type { Day } from '../ledger-model';
import { Metric } from '../ledger-ui';
import { CreditTable } from './movement-tables';

export function Sales({ day, onAccount }: { day: Day; onAccount: (id: string) => void }) {
  const cashEntry = day.movements.find(movement => movement.type === 'cash');
  return <>
    <div className="metrics two"><Metric label="مبيعات الكاش" value={day.summary.cash} icon={<Wallet />} />
      <Metric label="المبيعات الآجلة" value={day.summary.credit} icon={<UsersRound />} color="sand" /></div>
    <Panel title="إجمالي الكاش المسجّل"><p className="panel-copy">{cashEntry ? <Money value={cashEntry.amount} /> : 'لم يُسجّل إجمالي الكاش لهذا اليوم.'}</p></Panel>
    <Panel title="المبيعات الآجلة"><CreditTable day={day} onAccount={onAccount} /></Panel>
  </>;
}
