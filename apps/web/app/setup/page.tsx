import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthLayout } from '../../src/features/auth/auth-layout';
import { CredentialsForm } from '../../src/features/auth/credentials-form';
import styles from '../../src/features/auth/auth.module.css';
import { setupRequired } from '../../src/features/auth/session';

export default async function SetupPage() {
  if (!await setupRequired()) redirect('/login');
  return (
    <AuthLayout title="إنشاء الحساب الأول" subtitle="اختر اسم المستخدم وكلمة مرور من ٨ أحرف على الأقل.">
      <CredentialsForm mode="setup" />
      <Link className={styles.link} href="/login">العودة إلى تسجيل الدخول</Link>
    </AuthLayout>
  );
}
