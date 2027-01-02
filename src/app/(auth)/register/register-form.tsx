'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { describeRetryAfter, postJson } from '@/lib/http-client';

interface RegisterResponse {
  user: { id: string; name: string; email: string };
}

interface RegisterFormProps {
  readonly next: string | null;
}

export function RegisterForm({ next }: RegisterFormProps) {
  const router = useRouter();
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : '/login';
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
    if (password !== confirmation) {
      setPending(false);
      setFieldErrors({ passwordConfirmation: 'Password confirmation does not match.' });
      return;
    }

    const result = await postJson<RegisterResponse>('/api/auth/register', {
      name: formData.get('name'),
      email: formData.get('email'),
      password,
    });

    if (result.ok) {
      router.replace(next ?? '/projects');
      router.refresh();
      return;
    }

    setPending(false);
    if (result.status === 429) {
      setFormError(
        `${result.error.message ?? 'Too many registration attempts.'} ${describeRetryAfter(result.retryAfterSeconds)}`,
      );
      return;
    }
    if (result.error.fields) setFieldErrors(result.error.fields);
    setFormError(result.error.message ?? 'Failed to create account. Please try again.');
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <header className="form-header">
        <h1>Create account</h1>
        <p className="form-sub">Create an account to start managing your projects and teams.</p>
      </header>

      {formError ? (
        <p className="form-alert error" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="form-field">
        <label className="form-label" htmlFor="register-name">
          Name
        </label>
        <input
          id="register-name"
          name="name"
          type="text"
          className="form-input"
          autoComplete="name"
          required
          maxLength={120}
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
        />
        {fieldErrors.name ? (
          <p id="register-name-error" className="form-error">
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="register-email">
          Email
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          className="form-input"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? 'register-email-error' : 'register-email-hint'}
        />
        {fieldErrors.email ? (
          <p id="register-email-error" className="form-error">
            {fieldErrors.email}
          </p>
        ) : (
          <p id="register-email-hint" className="form-hint">
            Emails are not case-sensitive.
          </p>
        )}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="register-password">
          Password
        </label>
        <input
          id="register-password"
          name="password"
          type="password"
          className="form-input"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? 'register-password-error' : 'register-password-hint'}
        />
        {fieldErrors.password ? (
          <p id="register-password-error" className="form-error">
            {fieldErrors.password}
          </p>
        ) : (
          <p id="register-password-hint" className="form-hint">
            Minimum 8 characters.
          </p>
        )}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="register-password-confirm">
          Confirm password
        </label>
        <input
          id="register-password-confirm"
          name="passwordConfirmation"
          type="password"
          className="form-input"
          autoComplete="new-password"
          required
          aria-invalid={fieldErrors.passwordConfirmation ? true : undefined}
          aria-describedby={
            fieldErrors.passwordConfirmation ? 'register-password-confirm-error' : undefined
          }
        />
        {fieldErrors.passwordConfirmation ? (
          <p id="register-password-confirm-error" className="form-error">
            {fieldErrors.passwordConfirmation}
          </p>
        ) : null}
      </div>

      <div className="form-actions">
        <button type="submit" className="button button-primary form-submit" disabled={pending}>
          {pending ? 'Processing...' : 'Create account'}
        </button>
      </div>

      <p className="form-link">
        Already have an account?{' '}
        <Link href={loginHref} className="link">
          Sign in
        </Link>
      </p>
    </form>
  );
}
