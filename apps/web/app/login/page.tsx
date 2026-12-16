import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthLayout } from '../../src/features/auth/auth-layout';
import { CredentialsForm } from '../../src/features/auth/credentials-form';
import styles from '../../src/features/auth/auth.module.css';
import { getSession, setupRequired } from '../../src/features/auth/session';

export default async function LoginPage() {
  if (await getSession()) redirect('/');
  const setup = await setupRequired();
  return (
    <AuthLayout title="تسجيل الدخول" subtitle="أدخل بيانات حسابك للوصول إلى دفتر الأعلاف.">
      <CredentialsForm mode="login" />
      {setup && <Link className={styles.link} href="/setup">إنشاء الحساب الأول</Link>}
    </AuthLayout>
  );
}
