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
  // The token is sent in the URL fragment (#token=...) so it never reaches
  // the server via the URL/access logs; it is only sent to the API in the POST body.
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
        'The reset link is incomplete. Open the link from your email or request a new one.',
      );
      return;
    }
    if (password !== confirmation) {
      setPending(false);
      setFieldErrors({ passwordConfirmation: 'Password confirmation does not match.' });
      return;
    }

    const result = await postJson<ResetResponse>('/api/auth/reset-password', {
      token,
      password,
    });

    if (result.ok) {
      router.replace(result.data.redirectTo || '/login?status=reset');
      router.refresh();
      return;
    }

    setPending(false);
    if (result.error.fields) setFieldErrors(result.error.fields);
    setFormError(
      result.error.message ??
        'The password reset link is invalid, has already been used, or has expired.',
    );
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <header className="form-header">
        <h1>Reset password</h1>
        <p className="form-sub">Create a new password for your account. Minimum 8 characters.</p>
      </header>

      {formError ? (
        <p className="form-alert error" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="form-field">
        <label className="form-label" htmlFor="reset-password">
          New password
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
            Minimum 8 characters.
          </p>
        )}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="reset-password-confirm">
          Confirm new password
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
        After the password is changed, all active sessions are revoked and you will need to sign in
        again.
      </p>

      <div className="form-actions">
        <button type="submit" className="button button-primary form-submit" disabled={pending}>
          {pending ? 'Saving...' : 'Save new password'}
        </button>
      </div>

      <p className="form-link">
        <Link href="/forgot-password" className="link">
          Request a new reset link
        </Link>
      </p>
    </form>
  );
}
