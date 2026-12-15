import { useState } from 'react';
import { Panel } from '../../../shared/components';
import { labels, type Movement } from '../ledger-model';
import { MovementList } from './movement-tables';

function searchText(value: string | number | null | undefined) {
  return String(value ?? '').normalize('NFKC').toLowerCase()
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[أإآٱ]/g, 'ا').replace(/[\p{M}ـ]/gu, '').replace(/\s+/g, ' ').trim();
}

export function Activity({ records }: { records: Movement[] }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const term = searchText(query).replace(/^#\s*(?=\d)/, '');
  const matching = records.filter(item => {
    if (type && item.type !== type) return false;
    const fields = [item.number, item.party?.name, item.label, item.note, labels[item.type], ...item.applications.map(row => row.invoiceNumber)];
    return !term || fields.some(value => searchText(value).includes(term));
  });
  const filters = <div className="activity-filters">
    <input type="search" className="form-control form-control-sm" aria-label="بحث في الحركة" placeholder="رقم المستند أو الاسم"
      value={query} onChange={event => setQuery(event.target.value)} />
    <select className="form-select form-select-sm" aria-label="نوع الحركة" value={type} onChange={event => setType(event.target.value)}>
      <option value="">كل العمليات</option>{Object.entries(labels).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
    </select>
  </div>;
  return <Panel title="حركات اليوم" action={filters}><MovementList records={matching}
    empty={term || type ? 'لا توجد حركات تطابق البحث أو التصفية.' : undefined} /></Panel>;
}
