import { LockKeyhole, Wheat } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './auth.module.css';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <aside className={styles.brandPanel}>
          <div className="brand">
            <span className="brand-icon"><Wheat aria-hidden /></span>
            <div><strong>دفتر الأعلاف</strong><small dir="ltr">FeedLedger</small></div>
          </div>
          <div className={styles.brandCopy}>
            <p className={styles.tagline}>حركة الأعلاف،<br />يومًا بيوم.</p>
            <p>تابع مشتريات القضب ومبيعات الكاش والآجل، وراجع نتيجة اليوم عند الإقفال.</p>
          </div>
          <Wheat className={styles.watermark} aria-hidden />
        </aside>
        <section className={styles.formPanel} aria-labelledby="auth-title">
          <div className={styles.formContent}>
            <div className={styles.badge}><LockKeyhole aria-hidden /></div>
            <h1 id="auth-title">{title}</h1>
            <p className={styles.description}>{subtitle}</p>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
