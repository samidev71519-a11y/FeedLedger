import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import 'bootstrap/dist/css/bootstrap.rtl.min.css';
import './styles.css';

export const metadata: Metadata = { title: 'دفتر الأعلاف | FeedLedger' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
