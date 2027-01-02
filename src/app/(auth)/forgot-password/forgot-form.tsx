'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { describeRetryAfter, postJson } from '@/lib/http-client';

interface ForgotResponse {
  message: string;
}

const DEFAULT_SUCCESS =
  'If that email is registered, we have sent a password reset link. Check your inbox.';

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
        `${result.error.message ?? 'Too many requests.'} ${describeRetryAfter(result.retryAfterSeconds)}`,
      );
      return;
    }
    if (result.error.fields?.email) {
      setEmailError(result.error.fields.email);
      return;
    }
    setFormError(result.error.message ?? 'Failed to send request. Please try again.');
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <header className="form-header">
        <h1>Forgot password</h1>
        <p className="form-sub">
          Enter your account email. We will send you a link to create a new password.
        </p>
      </header>

      {successMessage ? (
        <p className="form-alert success" role="status">
          {successMessage}
        </p>
      ) : null}
      {formError ? (
        <p className="form-alert error" role="alert">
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

      <p className="form-hint">Reset links are valid for 1 hour and can only be used once.</p>

      <div className="form-actions">
        <button type="submit" className="button button-primary form-submit" disabled={pending}>
          {pending ? 'Sending...' : 'Send reset link'}
        </button>
      </div>

      <p className="form-link">
        Remember your password?{' '}
        <Link href="/login" className="link">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
