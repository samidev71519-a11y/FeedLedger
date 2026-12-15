import type { ReactNode } from 'react';
import { Money } from '../../shared/components';

export function Status({ closed }: { closed: boolean }) {
  return <span className={'badge rounded-pill pill ' + (closed ? 'mint' : 'sand')}>{closed ? 'مقفل' : 'مفتوح'}</span>;
}

export function Metric({ label, value, icon, color = 'mint', note }: {
  label: string; value: string; icon: ReactNode; color?: string; note?: string;
}) {
  return <article className="metric"><div className="metric-head"><span>{label}</span><span className={'metric-icon ' + color}>{icon}</span></div>
    <strong><Money value={value} /></strong>{note && <small className="metric-note">{note}</small>}
  </article>;
}
