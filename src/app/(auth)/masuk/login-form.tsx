'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { describeRetryAfter, postJson } from '@/lib/http-client';

interface LoginResponse {
  user: { id: string; name: string; email: string };
}

interface LoginFormProps {
  readonly notice: string | null;
  readonly next: string | null;
}

export function LoginForm({ notice, next }: LoginFormProps) {
  const router = useRouter();
  const registerHref = next ? `/daftar?next=${encodeURIComponent(next)}` : '/daftar';
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successNotice, setSuccessNotice] = useState<string | null>(notice);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFormError(null);
    setFieldErrors({});
    setSuccessNotice(null);

    const formData = new FormData(event.currentTarget);
    const result = await postJson<LoginResponse>('/api/auth/login', {
      email: formData.get('email'),
      password: formData.get('password'),
    });

    if (result.ok) {
      router.replace(next ?? '/proyek');
      router.refresh();
      return;
    }

    setPending(false);
    if (result.status === 429) {
      setFormError(
        `${result.error.message ?? 'Terlalu banyak percobaan masuk.'} ${describeRetryAfter(result.retryAfterSeconds)}`,
      );
      return;
    }
    if (result.error.fields) setFieldErrors(result.error.fields);
    setFormError(result.error.message ?? 'Gagal masuk. Silakan coba lagi.');
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <header className="form-header">
        <h1>Masuk</h1>
        <p className="form-sub">Masuk untuk melanjutkan ke ruang kerja Project Manager.</p>
      </header>

      {successNotice ? (
        <p className="form-alert success" role="status">
          {successNotice}
        </p>
      ) : null}
      {formError ? (
        <p className="form-alert galat" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="form-field">
        <label className="form-label" htmlFor="login-email">
          Email
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          className="form-input"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
        />
        {fieldErrors.email ? (
          <p id="login-email-error" className="form-error">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="login-password">
          Kata sandi
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          className="form-input"
          autoComplete="current-password"
          required
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
        />
        {fieldErrors.password ? (
          <p id="login-password-error" className="form-error">
            {fieldErrors.password}
          </p>
        ) : null}
      </div>

      <div className="form-actions">
        <button type="submit" className="tombol tombol-utama form-submit" disabled={pending}>
          {pending ? 'Memproses…' : 'Masuk'}
        </button>
      </div>

      <p className="form-tautan">
        <Link href="/lupa-kata-sandi" className="tautan">
          Lupa kata sandi?
        </Link>
      </p>
      <p className="form-tautan">
        Belum punya akun?{' '}
        <Link href={registerHref} className="tautan">
          Daftar sekarang
        </Link>
      </p>
    </form>
  );
}
