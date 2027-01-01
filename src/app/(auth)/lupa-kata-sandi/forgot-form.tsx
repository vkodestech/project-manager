'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { describeRetryAfter, postJson } from '@/lib/http-client';

interface ForgotResponse {
  message: string;
}

const DEFAULT_SUCCESS =
  'Jika email tersebut terdaftar, kami sudah mengirim tautan atur ulang kata sandi. Periksa kotak masuk Anda.';

export function ForgotForm() {
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFormError(null);
    setEmailError(null);
    setSuccessMessage(null);

    const formData = new FormData(event.currentTarget);
    const result = await postJson<ForgotResponse>('/api/auth/forgot-password', {
      email: formData.get('email'),
    });

    setPending(false);
    if (result.ok) {
      setSuccessMessage(result.data.message || DEFAULT_SUCCESS);
      return;
    }
    if (result.status === 429) {
      setFormError(
        `${result.error.message ?? 'Terlalu banyak permintaan.'} ${describeRetryAfter(result.retryAfterSeconds)}`,
      );
      return;
    }
    if (result.error.fields?.email) {
      setEmailError(result.error.fields.email);
      return;
    }
    setFormError(result.error.message ?? 'Gagal mengirim permintaan. Silakan coba lagi.');
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <header className="form-header">
        <h1>Lupa kata sandi</h1>
        <p className="form-sub">
          Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru.
        </p>
      </header>

      {successMessage ? (
        <p className="form-alert success" role="status">
          {successMessage}
        </p>
      ) : null}
      {formError ? (
        <p className="form-alert galat" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="form-field">
        <label className="form-label" htmlFor="forgot-email">
          Email
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          className="form-input"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? 'forgot-email-error' : undefined}
        />
        {emailError ? (
          <p id="forgot-email-error" className="form-error">
            {emailError}
          </p>
        ) : null}
      </div>

      <p className="form-hint">Tautan atur ulang berlaku 1 jam dan hanya dapat dipakai satu kali.</p>

      <div className="form-actions">
        <button type="submit" className="tombol tombol-utama form-submit" disabled={pending}>
          {pending ? 'Mengirim…' : 'Kirim tautan atur ulang'}
        </button>
      </div>

      <p className="form-tautan">
        Ingat kata sandi Anda?{' '}
        <Link href="/masuk" className="tautan">
          Kembali ke halaman masuk
        </Link>
      </p>
    </form>
  );
}
