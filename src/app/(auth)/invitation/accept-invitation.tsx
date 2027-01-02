'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/shell/icons';
import { postJson } from '@/lib/http-client';

const STORAGE_KEY = 'pm-invitation-token';

type Role = 'ADMIN' | 'MEMBER';
type Status = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

interface InvitationPreview {
  readonly teamName: string;
  readonly role: Role;
  readonly divisionName: string | null;
  readonly status: Status;
  readonly expiresAt: string;
  readonly emailMatch: boolean;
}

interface PreviewResponse {
  readonly invitation: InvitationPreview;
}

interface AcceptResponse {
  readonly ok: true;
  readonly team: { readonly id: string; readonly name: string };
  readonly role: Role;
  readonly alreadyMember: boolean;
}

type Phase =
  | { readonly kind: 'loading' }
  | { readonly kind: 'no-token' }
  | { readonly kind: 'login' }
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'ready';
      readonly token: string;
      readonly invitation: InvitationPreview;
    };

type Props = {
  readonly currentEmail: string | null;
};

function readHashToken(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return null;
  return new URLSearchParams(raw).get('token');
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

const STATUS_MESSAGES: Record<Exclude<Status, 'PENDING'>, string> = {
  ACCEPTED: 'This invitation has already been used.',
  REVOKED: 'This invitation was revoked by the team admin.',
  EXPIRED: 'This invitation has expired. Ask the team admin to resend the invitation.',
};

export function AcceptInvitation({ currentEmail }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [pending, setPending] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [emailMismatch, setEmailMismatch] = useState(false);
  const [hashVersion, setHashVersion] = useState(0);

  // Invitation links that differ within the same tab only change the URL fragment;
  // listen for hashchange so the new token is checked again immediately.
  useEffect(() => {
    function onHashChange() {
      setHashVersion((value) => value + 1);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let alive = true;

    async function check() {
      setPhase({ kind: 'loading' });
      setAcceptError(null);
      setEmailMismatch(false);
      const hashToken = readHashToken()?.trim();
      let token = hashToken ?? '';
      if (token) {
        sessionStorage.setItem(STORAGE_KEY, token);
      } else {
        token = sessionStorage.getItem(STORAGE_KEY) ?? '';
      }

      if (!token) {
        if (alive) setPhase({ kind: 'no-token' });
        return;
      }

      if (!currentEmail) {
        if (alive) setPhase({ kind: 'login' });
        return;
      }

      const result = await postJson<PreviewResponse>('/api/invitations/lookup', { token });
      if (!alive) return;

      if (result.ok) {
        setEmailMismatch(!result.data.invitation.emailMatch);
        setPhase({ kind: 'ready', token, invitation: result.data.invitation });
        return;
      }
      if (result.status === 401) {
        setPhase({ kind: 'login' });
        return;
      }
      if (result.status === 404) {
        sessionStorage.removeItem(STORAGE_KEY);
      }
      setPhase({
        kind: 'error',
        message: result.error.message ?? 'Invitation not found or the link is invalid.',
      });
    }

    void check();
    return () => {
      alive = false;
    };
  }, [currentEmail, hashVersion]);

  async function switchAccount() {
    if (pending) return;
    setPending(true);
    setAcceptError(null);
    const result = await postJson('/api/auth/logout', {});
    setPending(false);
    if (!result.ok) {
      setAcceptError(result.error.message ?? 'Failed to sign out. Try again.');
      return;
    }
    router.replace('/login?next=%2Finvitation');
    router.refresh();
  }

  async function accept(token: string) {
    if (pending) return;
    setPending(true);
    setAcceptError(null);
    const result = await postJson<AcceptResponse>('/api/invitations/accept', { token });
    if (result.ok) {
      sessionStorage.removeItem(STORAGE_KEY);
      router.replace('/projects');
      router.refresh();
      return;
    }
    setPending(false);
    if (result.status === 401) {
      setPhase({ kind: 'login' });
      return;
    }
    if (result.status === 403) {
      setEmailMismatch(true);
      setAcceptError(
        result.error.message ?? 'This invitation is addressed to a different email address.',
      );
      return;
    }
    if (result.status === 404) {
      sessionStorage.removeItem(STORAGE_KEY);
      setPhase({
        kind: 'error',
        message: result.error.message ?? 'Invitation not found or the link is invalid.',
      });
      return;
    }
    if (result.status === 409 || result.status === 410) {
      setPhase({
        kind: 'error',
        message: result.error.message ?? 'This invitation is no longer valid.',
      });
      return;
    }
    setAcceptError(result.error.message ?? 'Failed to accept the invitation. Try again.');
  }

  if (phase.kind === 'loading') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Team invitation</h1>
          <p className="form-sub">Checking your invitation link...</p>
        </header>
        <p className="note" role="status" aria-live="polite">
          Loading invitation...
        </p>
      </div>
    );
  }

  if (phase.kind === 'no-token') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Team invitation</h1>
          <p className="form-sub">The invitation link is incomplete or no longer valid.</p>
        </header>
        <p className="form-alert error" role="alert">
          Open the invitation link from the email you received.
        </p>
        <div className="form-actions">
          <Link href={currentEmail ? '/projects' : '/login'} className="button button-primary form-submit">
            {currentEmail ? 'Go to Projects' : 'Sign in'}
          </Link>
        </div>
      </div>
    );
  }

  if (phase.kind === 'login') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Team invitation</h1>
          <p className="form-sub">
            Sign in or create an account with the invited email address to accept this invitation.
          </p>
        </header>
        <div className="form-actions">
          <Link
            href="/login?next=%2Finvitation"
            className="button button-primary form-submit"
            prefetch={false}
          >
            Sign in to accept
          </Link>
          <Link
            href="/register?next=%2Finvitation"
            className="button form-submit"
            prefetch={false}
          >
            Create a new account
          </Link>
        </div>
        <p className="form-link">
          Already have an account?{' '}
          <Link href="/login?next=%2Finvitation" className="link" prefetch={false}>
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  if (phase.kind === 'error') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Team invitation</h1>
          <p className="form-sub">The invitation could not be processed.</p>
        </header>
        <p className="form-alert error" role="alert">
          {phase.message}
        </p>
        <div className="form-actions">
          <Link href={currentEmail ? '/projects' : '/login'} className="button button-primary form-submit">
            {currentEmail ? 'Go to Projects' : 'Sign in'}
          </Link>
        </div>
      </div>
    );
  }

  const { invitation, token } = phase;

  if (invitation.status !== 'PENDING') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Team invitation</h1>
          <p className="form-sub">Invitation to the {invitation.teamName} team.</p>
        </header>
        <p className="form-alert error" role="alert">
          {STATUS_MESSAGES[invitation.status]}
        </p>
        <div className="form-actions">
          <Link href="/projects" className="button button-primary form-submit">
            Go to Projects
          </Link>
        </div>
      </div>
    );
  }

  if (emailMismatch || !invitation.emailMatch) {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Team invitation</h1>
          <p className="form-sub">
            You have been invited to join the {invitation.teamName} team as{' '}
            {ROLE_LABELS[invitation.role]}
            {invitation.divisionName ? ` in the ${invitation.divisionName} division` : ''}.
          </p>
        </header>
        <p className="form-alert error" role="alert">
          {acceptError ??
            'This invitation is addressed to a different email address. Sign in with the invited account to accept it.'}
        </p>
        {currentEmail ? (
          <p className="note">You are signed in as {currentEmail}.</p>
        ) : null}
        <div className="form-actions">
          <button
            type="button"
            className="button button-primary form-submit"
            disabled={pending}
            onClick={() => void switchAccount()}
          >
            {pending ? 'Processing...' : 'Sign out and switch account'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="form">
      <header className="form-header">
        <h1>Team invitation</h1>
        <p className="form-sub">
          You have been invited to join the following team on Project Manager.
        </p>
      </header>

      <div className="invitation-summary">
        <span className="invitation-icon" aria-hidden="true">
          <Icon name="users" size={22} />
        </span>
        <div className="invitation-text">
          <p className="eyebrow">Team</p>
          <h2 className="invitation-team">{invitation.teamName}</h2>
          <p className="note">
            Role: {ROLE_LABELS[invitation.role]}
            {invitation.divisionName ? ` · Division: ${invitation.divisionName}` : ''} · Valid until{' '}
            {formatDate(invitation.expiresAt)}
          </p>
        </div>
      </div>

      {acceptError ? (
        <p className="form-alert error" role="alert">
          {acceptError}
        </p>
      ) : null}

      <div className="form-actions">
        <button
          type="button"
          className="button button-primary form-submit"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() => void accept(token)}
        >
          {pending ? 'Accepting...' : 'Accept invitation'}
        </button>
      </div>

      <p className="form-link">
        Not your account?{' '}
        <button type="button" className="link link-button" onClick={() => void switchAccount()}>
          Sign out and switch account
        </button>
      </p>
    </div>
  );
}
