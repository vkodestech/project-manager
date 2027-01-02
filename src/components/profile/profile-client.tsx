'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAnnounce } from '@/components/shell/providers';
import { describeRetryAfter, patchJson, postJson } from '@/lib/http-client';

export interface ProfileUser {
  readonly name: string;
  readonly email: string;
}

interface Props {
  readonly user: ProfileUser;
}

export function ProfileClient({ user }: Props) {
  const router = useRouter();
  const announce = useAnnounce();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string>>({});
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profilePending, setProfilePending] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<Record<string, string>>({});
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordPending, setPasswordPending] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profilePending) return;
    setProfilePending(true);
    setProfileFieldErrors({});
    setProfileError(null);
    setProfileSuccess(null);

    const result = await patchJson<{ user: ProfileUser }>('/api/profile', { name, email });
    setProfilePending(false);
    if (!result.ok) {
      if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        setProfileFieldErrors(result.error.fields);
      } else {
        setProfileError(result.error.message ?? 'Failed to save profile. Try again.');
      }
      return;
    }

    setName(result.data.user.name);
    setEmail(result.data.user.email);
    setProfileSuccess('Profile updated.');
    announce('Profile updated.');
    router.refresh();
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordPending) return;
    setPasswordFieldErrors({});
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword !== confirmPassword) {
      setPasswordFieldErrors({ confirmPassword: 'Password confirmation does not match.' });
      return;
    }

    setPasswordPending(true);
    const result = await postJson<{ ok: boolean; message?: string }>('/api/profile/password', {
      currentPassword,
      newPassword,
    });
    setPasswordPending(false);
    if (!result.ok) {
      if (result.status === 429) {
        setPasswordError(
          `${result.error.message ?? 'Too many password change attempts.'} ${describeRetryAfter(result.retryAfterSeconds)}`,
        );
      } else if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        setPasswordFieldErrors(result.error.fields);
      } else {
        setPasswordError(result.error.message ?? 'Failed to change password. Try again.');
      }
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSuccess('Password updated. Other active sessions have been signed out.');
    announce('Password updated.');
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">Account</p>
          <h1>Profile</h1>
          <p className="page-sub">
            Update your name and email address, or change the password for your account.
          </p>
        </div>
      </header>

      <div className="profile-layout">
        <section className="card profile-card" aria-labelledby="profile-details-title">
          <div className="section-header">
            <div>
              <h2 id="profile-details-title">Profile details</h2>
              <p className="note">
                Your name appears on the Board, comments, and member list. Your email is used to
                sign in.
              </p>
            </div>
          </div>

          <form id="profile-details-form" className="form" onSubmit={saveProfile} noValidate>
            {profileSuccess ? (
              <p className="form-alert success" role="status">
                {profileSuccess}
              </p>
            ) : null}
            {profileError ? (
              <p className="form-alert error" role="alert">
                {profileError}
              </p>
            ) : null}

            <div className="form-field">
              <label className="form-label" htmlFor="profile-name">
                Name
              </label>
              <input
                id="profile-name"
                name="name"
                type="text"
                className="form-input"
                autoComplete="name"
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={profileFieldErrors.name ? true : undefined}
                aria-describedby={
                  profileFieldErrors.name ? 'profile-name-error' : 'profile-name-hint'
                }
              />
              {profileFieldErrors.name ? (
                <p id="profile-name-error" className="form-error" role="alert">
                  {profileFieldErrors.name}
                </p>
              ) : (
                <p id="profile-name-hint" className="form-hint">
                  The name shown across your workspace.
                </p>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="profile-email">
                Email
              </label>
              <input
                id="profile-email"
                name="email"
                type="email"
                className="form-input"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={profileFieldErrors.email ? true : undefined}
                aria-describedby={
                  profileFieldErrors.email ? 'profile-email-error' : 'profile-email-hint'
                }
              />
              {profileFieldErrors.email ? (
                <p id="profile-email-error" className="form-error" role="alert">
                  {profileFieldErrors.email}
                </p>
              ) : (
                <p id="profile-email-hint" className="form-hint">
                  Email is not case-sensitive.
                </p>
              )}
            </div>

            <div className="form-actions">
              <button type="submit" className="button button-primary" disabled={profilePending}>
                {profilePending ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>

        <section className="card profile-card" aria-labelledby="profile-password-title">
          <div className="section-header">
            <div>
              <h2 id="profile-password-title">Change password</h2>
              <p className="note">
                Enter your current password and choose a new one. Other active sessions will be
                signed out.
              </p>
            </div>
          </div>

          <form id="profile-password-form" className="form" onSubmit={changePassword} noValidate>
            {passwordSuccess ? (
              <p className="form-alert success" role="status">
                {passwordSuccess}
              </p>
            ) : null}
            {passwordError ? (
              <p className="form-alert error" role="alert">
                {passwordError}
              </p>
            ) : null}

            <div className="form-field">
              <label className="form-label" htmlFor="profile-current-password">
                Current password
              </label>
              <input
                id="profile-current-password"
                name="currentPassword"
                type="password"
                className="form-input"
                autoComplete="current-password"
                required
                maxLength={128}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                aria-invalid={passwordFieldErrors.currentPassword ? true : undefined}
                aria-describedby={
                  passwordFieldErrors.currentPassword ? 'profile-current-password-error' : undefined
                }
              />
              {passwordFieldErrors.currentPassword ? (
                <p id="profile-current-password-error" className="form-error" role="alert">
                  {passwordFieldErrors.currentPassword}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="profile-new-password">
                New password
              </label>
              <input
                id="profile-new-password"
                name="newPassword"
                type="password"
                className="form-input"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                aria-invalid={passwordFieldErrors.newPassword ? true : undefined}
                aria-describedby={
                  passwordFieldErrors.newPassword
                    ? 'profile-new-password-error'
                    : 'profile-new-password-hint'
                }
              />
              {passwordFieldErrors.newPassword ? (
                <p id="profile-new-password-error" className="form-error" role="alert">
                  {passwordFieldErrors.newPassword}
                </p>
              ) : (
                <p id="profile-new-password-hint" className="form-hint">
                  Minimum 8 characters.
                </p>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="profile-confirm-password">
                Confirm new password
              </label>
              <input
                id="profile-confirm-password"
                name="confirmPassword"
                type="password"
                className="form-input"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                aria-invalid={passwordFieldErrors.confirmPassword ? true : undefined}
                aria-describedby={
                  passwordFieldErrors.confirmPassword
                    ? 'profile-confirm-password-error'
                    : undefined
                }
              />
              {passwordFieldErrors.confirmPassword ? (
                <p id="profile-confirm-password-error" className="form-error" role="alert">
                  {passwordFieldErrors.confirmPassword}
                </p>
              ) : null}
            </div>

            <div className="form-actions">
              <button type="submit" className="button button-primary" disabled={passwordPending}>
                {passwordPending ? 'Updating...' : 'Change password'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
