'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Ikon } from '@/components/shell/icons';
import { postJson } from '@/lib/http-client';

const STORAGE_KEY = 'pm-undangan-token';

type Peran = 'ADMIN' | 'MEMBER';
type Status = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

const PERAN_LABEL: Record<Peran, string> = {
  ADMIN: 'Admin',
  MEMBER: 'Anggota',
};

interface InvitationPreview {
  readonly teamName: string;
  readonly role: Peran;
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
  readonly role: Peran;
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

function formatTanggal(iso: string): string {
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(tanggal);
}

const STATUS_MESSAGES: Record<Exclude<Status, 'PENDING'>, string> = {
  ACCEPTED: 'Undangan ini sudah digunakan.',
  REVOKED: 'Undangan ini sudah dibatalkan oleh admin tim.',
  EXPIRED: 'Undangan ini sudah kedaluwarsa. Minta admin tim mengirim ulang undangan.',
};

export function TerimaUndangan({ currentEmail }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [pending, setPending] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [emailMismatch, setEmailMismatch] = useState(false);
  const [hashVersion, setHashVersion] = useState(0);

  // Tautan undangan berbeda di tab yang sama hanya mengubah fragmen URL;
  // dengar hashchange agar token baru langsung diperiksa ulang.
  useEffect(() => {
    function onHashChange() {
      setHashVersion((value) => value + 1);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let alive = true;

    async function periksa() {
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

      const result = await postJson<PreviewResponse>('/api/invitations/lihat', { token });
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
        message: result.error.message ?? 'Undangan tidak ditemukan atau tautan tidak valid.',
      });
    }

    void periksa();
    return () => {
      alive = false;
    };
  }, [currentEmail, hashVersion]);

  async function gantiAkun() {
    if (pending) return;
    setPending(true);
    setAcceptError(null);
    const result = await postJson('/api/auth/logout', {});
    setPending(false);
    if (!result.ok) {
      setAcceptError(result.error.message ?? 'Gagal keluar. Coba lagi.');
      return;
    }
    router.replace('/masuk?next=%2Fundangan');
    router.refresh();
  }

  async function terima(token: string) {
    if (pending) return;
    setPending(true);
    setAcceptError(null);
    const result = await postJson<AcceptResponse>('/api/invitations/terima', { token });
    if (result.ok) {
      sessionStorage.removeItem(STORAGE_KEY);
      router.replace('/proyek');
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
      setAcceptError(result.error.message ?? 'Undangan ini ditujukan untuk alamat email lain.');
      return;
    }
    if (result.status === 404) {
      sessionStorage.removeItem(STORAGE_KEY);
      setPhase({
        kind: 'error',
        message: result.error.message ?? 'Undangan tidak ditemukan atau tautan tidak valid.',
      });
      return;
    }
    if (result.status === 409 || result.status === 410) {
      setPhase({
        kind: 'error',
        message: result.error.message ?? 'Undangan ini sudah tidak berlaku.',
      });
      return;
    }
    setAcceptError(result.error.message ?? 'Gagal menerima undangan. Coba lagi.');
  }

  if (phase.kind === 'loading') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Undangan tim</h1>
          <p className="form-sub">Memeriksa tautan undangan Anda...</p>
        </header>
        <p className="catatan" role="status" aria-live="polite">
          Memuat undangan...
        </p>
      </div>
    );
  }

  if (phase.kind === 'no-token') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Undangan tim</h1>
          <p className="form-sub">Tautan undangan tidak lengkap atau sudah tidak berlaku.</p>
        </header>
        <p className="form-alert galat" role="alert">
          Buka kembali tautan undangan dari email yang Anda terima.
        </p>
        <div className="form-actions">
          <Link href={currentEmail ? '/proyek' : '/masuk'} className="tombol tombol-utama form-submit">
            {currentEmail ? 'Ke halaman Proyek' : 'Masuk'}
          </Link>
        </div>
      </div>
    );
  }

  if (phase.kind === 'login') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Undangan tim</h1>
          <p className="form-sub">
            Masuk atau daftar dengan alamat email yang diundang untuk menerima undangan ini.
          </p>
        </header>
        <div className="form-actions">
          <Link
            href="/masuk?next=%2Fundangan"
            className="tombol tombol-utama form-submit"
            prefetch={false}
          >
            Masuk untuk menerima
          </Link>
          <Link
            href="/daftar?next=%2Fundangan"
            className="tombol form-submit"
            prefetch={false}
          >
            Daftar akun baru
          </Link>
        </div>
        <p className="form-tautan">
          Sudah punya akun?{' '}
          <Link href="/masuk?next=%2Fundangan" className="tautan" prefetch={false}>
            Masuk
          </Link>
        </p>
      </div>
    );
  }

  if (phase.kind === 'error') {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Undangan tim</h1>
          <p className="form-sub">Undangan tidak dapat diproses.</p>
        </header>
        <p className="form-alert galat" role="alert">
          {phase.message}
        </p>
        <div className="form-actions">
          <Link href={currentEmail ? '/proyek' : '/masuk'} className="tombol tombol-utama form-submit">
            {currentEmail ? 'Ke halaman Proyek' : 'Masuk'}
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
          <h1>Undangan tim</h1>
          <p className="form-sub">Undangan ke tim {invitation.teamName}.</p>
        </header>
        <p className="form-alert galat" role="alert">
          {STATUS_MESSAGES[invitation.status]}
        </p>
        <div className="form-actions">
          <Link href="/proyek" className="tombol tombol-utama form-submit">
            Ke halaman Proyek
          </Link>
        </div>
      </div>
    );
  }

  if (emailMismatch || !invitation.emailMatch) {
    return (
      <div className="form">
        <header className="form-header">
          <h1>Undangan tim</h1>
          <p className="form-sub">
            Anda diundang bergabung dengan tim {invitation.teamName} sebagai{' '}
            {PERAN_LABEL[invitation.role]}.
          </p>
        </header>
        <p className="form-alert galat" role="alert">
          {acceptError ??
            'Undangan ini ditujukan untuk alamat email lain. Masuk dengan akun yang diundang untuk menerimanya.'}
        </p>
        {currentEmail ? (
          <p className="catatan">Anda sedang masuk sebagai {currentEmail}.</p>
        ) : null}
        <div className="form-actions">
          <button
            type="button"
            className="tombol tombol-utama form-submit"
            disabled={pending}
            onClick={() => void gantiAkun()}
          >
            {pending ? 'Memproses...' : 'Keluar dan ganti akun'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="form">
      <header className="form-header">
        <h1>Undangan tim</h1>
        <p className="form-sub">
          Anda diundang bergabung dengan tim berikut di Project Manager.
        </p>
      </header>

      <div className="undangan-ringkas">
        <span className="undangan-ikon" aria-hidden="true">
          <Ikon nama="users" ukuran={22} />
        </span>
        <div className="undangan-teks">
          <p className="eyebrow">Tim</p>
          <h2 className="undangan-tim">{invitation.teamName}</h2>
          <p className="catatan">
            Peran: {PERAN_LABEL[invitation.role]} · Berlaku sampai{' '}
            {formatTanggal(invitation.expiresAt)}
          </p>
        </div>
      </div>

      {acceptError ? (
        <p className="form-alert galat" role="alert">
          {acceptError}
        </p>
      ) : null}

      <div className="form-actions">
        <button
          type="button"
          className="tombol tombol-utama form-submit"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() => void terima(token)}
        >
          {pending ? 'Menerima...' : 'Terima undangan'}
        </button>
      </div>

      <p className="form-tautan">
        Bukan akun Anda?{' '}
        <button type="button" className="tautan tautan-tombol" onClick={() => void gantiAkun()}>
          Keluar dan ganti akun
        </button>
      </p>
    </div>
  );
}
