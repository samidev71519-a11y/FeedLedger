import Link from 'next/link';
import { BarChart3, CalendarDays, Clock, LayoutDashboard, ShoppingBag, ShoppingCart, UserRoundPlus, UsersRound, Wheat } from 'lucide-react';
import type { ReactNode } from 'react';
import { dateLabel } from '../../shared/format';
import { LogoutButton } from '../auth/logout-button';
import { pages, type Page } from './navigation';

const icons = {
  dashboard: LayoutDashboard, activity: Clock, reports: BarChart3, sales: ShoppingCart, purchases: ShoppingBag, accounts: UsersRound,
};

export function LedgerShell({ page, query, today, children }: {
  page: Page; query?: string; today?: string; children: ReactNode;
}) {
  const Icon = icons[page];
  const navLink = (key: Page) => {
    const NavIcon = icons[key];
    const suffix = query ? key === 'reports' ? '?month=' + query.slice(0, 7) : '?date=' + query : '';
    return <Link key={key} className={'nav-item' + (page === key ? ' active' : '')} aria-current={page === key ? 'page' : undefined}
      href={pages[key].path + suffix}><NavIcon /><span>{pages[key].title}</span></Link>;
  };

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Wheat /></span><div><strong>دفتر الأعلاف</strong><small dir="ltr">FeedLedger</small></div></div>
      <nav aria-label="التنقل الرئيسي">
        <div className="nav-group"><span>المتابعة</span>{(['dashboard', 'activity', 'reports'] as const).map(navLink)}</div>
        <div className="nav-group"><span>العمليات</span>{(['sales', 'purchases', 'accounts'] as const).map(navLink)}</div>
        <div className="nav-group"><span>الحساب</span>
          <Link href="/users" className="nav-item"><UserRoundPlus aria-hidden />إضافة مستخدم</Link>
          <LogoutButton />
        </div>
      </nav>
    </aside>
    <div className="workspace">
      <header className="topbar"><span><Icon />{pages[page].title}</span>{today && <span><CalendarDays />{dateLabel(today)}</span>}</header>
      <main className="content">{children}</main>
      <footer className="footer"><span>دفتر الأعلاف</span><span>توقيت الرياض</span></footer>
    </div>
  </div>;
}
