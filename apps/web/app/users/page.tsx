import Link from 'next/link';
import { AuthLayout } from '../../src/features/auth/auth-layout';
import { CredentialsForm } from '../../src/features/auth/credentials-form';
import styles from '../../src/features/auth/auth.module.css';
import { requireSession } from '../../src/features/auth/session';

export default async function UsersPage() {
  await requireSession();
  return (
    <AuthLayout title="إضافة مستخدم" subtitle="أدخل اسم المستخدم وكلمة مرور من ٨ أحرف على الأقل.">
      <CredentialsForm mode="users" />
      <Link className={styles.link} href="/">العودة إلى لوحة اليوم</Link>
    </AuthLayout>
  );
}
