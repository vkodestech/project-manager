'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/lib/http-client';

interface ResetResponse {
  message: string;
  redirectTo: string;
}

function readTokenFromLocation(): string {
  // Token dikirim di fragmen URL (#token=...) agar tidak pernah sampai ke
  // server lewat URL/log akses; baru dikirim ke API lewat body POST.
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return '';
  const params = new URLSearchParams(raw);
  return params.get('token')?.trim() ?? '';
}

export function ResetForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFormError(null);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get('password') ?? '');
    const confirmation = String(formData.get('passwordConfirmation') ?? '');
    const token = readTokenFromLocation();

    if (!token) {
      setPending(false);
      setFormError(
        'Tautan atur ulang tidak lengkap. Buka kembali tautan dari email atau minta tautan baru.',
      );
      return;
    }
    if (password !== confirmation) {
      setPending(false);
      setFieldErrors({ passwordConfirmation: 'Konfirmasi kata sandi tidak cocok.' });
      return;
    }

    const result = await postJson<ResetResponse>('/api/auth/reset-password', {
      token,
      password,
    });

    if (result.ok) {
      router.replace(result.data.redirectTo || '/masuk?status=reset');
      router.refresh();
      return;
    }

    setPending(false);
    if (result.error.fields) setFieldErrors(result.error.fields);
    setFormError(
      result.error.message ??
        'Tautan atur ulang kata sandi tidak valid, sudah dipakai, atau sudah kedaluwarsa.',
    );
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <header className="form-header">
        <h1>Atur ulang kata sandi</h1>
        <p className="form-sub">Buat kata sandi baru untuk akun Anda. Minimal 8 karakter.</p>
      </header>

      {formError ? (
        <p className="form-alert galat" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="form-field">
        <label className="form-label" htmlFor="reset-password">
          Kata sandi baru
        </label>
        <input
          id="reset-password"
          name="password"
          type="password"
          className="form-input"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? 'reset-password-error' : 'reset-password-hint'}
        />
        {fieldErrors.password ? (
          <p id="reset-password-error" className="form-error">
            {fieldErrors.password}
          </p>
        ) : (
          <p id="reset-password-hint" className="form-hint">
            Minimal 8 karakter.
          </p>
        )}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="reset-password-confirm">
          Ulangi kata sandi baru
        </label>
        <input
          id="reset-password-confirm"
          name="passwordConfirmation"
          type="password"
          className="form-input"
          autoComplete="new-password"
          required
          aria-invalid={fieldErrors.passwordConfirmation ? true : undefined}
          aria-describedby={
            fieldErrors.passwordConfirmation ? 'reset-password-confirm-error' : undefined
          }
        />
        {fieldErrors.passwordConfirmation ? (
          <p id="reset-password-confirm-error" className="form-error">
            {fieldErrors.passwordConfirmation}
          </p>
        ) : null}
      </div>

      <p className="form-hint">
        Setelah kata sandi diubah, semua sesi aktif dicabut dan Anda perlu masuk kembali.
      </p>

      <div className="form-actions">
        <button type="submit" className="tombol tombol-utama form-submit" disabled={pending}>
          {pending ? 'Menyimpan…' : 'Simpan kata sandi baru'}
        </button>
      </div>

      <p className="form-tautan">
        <Link href="/lupa-kata-sandi" className="tautan">
          Minta tautan atur ulang baru
        </Link>
      </p>
    </form>
  );
}
