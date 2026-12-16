'use client';

import { ArrowLeft, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../../shared/api';
import styles from './auth.module.css';

type Mode = 'login' | 'setup' | 'users';

export function CredentialsForm({ mode }: { mode: Mode }) {
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const login = mode === 'login';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/auth/' + mode, fields);
      if (mode === 'users') {
        form.reset();
        setShowPassword(false);
        setNotice('أضيف المستخدم ويمكنه تسجيل الدخول الآن.');
      } else {
        window.location.replace(login ? '/' : '/login');
        return;
      }
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'تعذّر الاتصال بدفتر الأعلاف. حاول مجددًا.');
    }
    setBusy(false);
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-busy={busy}>
      <label className={styles.field}>
        <span>اسم المستخدم</span>
        <span className={styles.control}>
          <UserRound aria-hidden />
          <input name="username" autoComplete={mode === 'users' ? 'off' : 'username'} placeholder="أدخل اسم المستخدم" maxLength={80} required />
        </span>
      </label>
      <div className={styles.field}>
        <label htmlFor="account-password">كلمة المرور</label>
        <div className={styles.control}>
          <LockKeyhole aria-hidden />
          <input id="account-password" name="password" type={showPassword ? 'text' : 'password'}
            autoComplete={login ? 'current-password' : 'new-password'} placeholder="أدخل كلمة المرور"
            minLength={login ? undefined : 8} maxLength={128} required />
          <button type="button" className={styles.toggle}
            aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            onClick={() => setShowPassword(value => !value)}>
            {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </button>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <button type="submit" className={'btn btn-primary ' + styles.submit} disabled={busy}>
        {busy ? (login ? 'جارٍ تسجيل الدخول…' : 'جارٍ حفظ المستخدم…') : (login ? 'دخول' : 'حفظ المستخدم')}
        <ArrowLeft aria-hidden />
      </button>
    </form>
  );
}
