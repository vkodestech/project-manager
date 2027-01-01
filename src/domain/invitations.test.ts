import { describe, expect, it } from 'vitest';
import {
  assertInviter,
  buildInvitationUrl,
  createInvitationExpiry,
  EMAIL_MAX_LENGTH,
  InvalidEmailError,
  InvalidInvitationError,
  INVITATION_TTL_DAYS,
  invitationStatus,
  isInvitationAcceptable,
  isInvitationActive,
  isValidEmail,
  isValidInvitationTokenFormat,
  normalizeEmail,
  prepareInvitation,
  readInvitationToken,
  validateInvitationCreate,
  type InvitationTimestamps,
} from './invitations';
import { generateToken, hashToken } from './tokens';
import type { TeamMembership } from './authz';

const NOW = new Date('2026-12-31T10:00:00.000Z');

const baseInvitation: InvitationTimestamps = {
  expiresAt: new Date('2027-01-07T10:00:00.000Z'),
  acceptedAt: null,
  revokedAt: null,
};

const adminTeamA: TeamMembership = { teamId: 'team-a', userId: 'u-1', role: 'ADMIN' };
const memberTeamA: TeamMembership = { teamId: 'team-a', userId: 'u-2', role: 'MEMBER' };
const adminTeamB: TeamMembership = { teamId: 'team-b', userId: 'u-3', role: 'ADMIN' };

describe('normalizeEmail', () => {
  it('menormalkan spasi dan huruf besar', () => {
    expect(normalizeEmail('  Budi.Santoso@Example.COM ')).toBe('budi.santoso@example.com');
  });

  it('menolak email kosong atau format salah', () => {
    for (const input of ['', '   ', 'bukan-email', 'a@b', 'a b@c.com', '@example.com', 'user@.com']) {
      expect(() => normalizeEmail(input)).toThrow(InvalidEmailError);
      expect(isValidEmail(input)).toBe(false);
    }
  });

  it('menolak email melebihi 320 karakter', () => {
    const tooLong = `${'a'.repeat(EMAIL_MAX_LENGTH)}@example.com`;
    expect(() => normalizeEmail(tooLong)).toThrow(InvalidEmailError);
  });
});

describe('masa berlaku undangan', () => {
  it(`berlaku ${INVITATION_TTL_DAYS} hari sejak dibuat`, () => {
    const expiry = createInvitationExpiry(NOW);
    expect(expiry.toISOString()).toBe('2027-01-07T10:00:00.000Z');
    expect(expiry.getTime() - NOW.getTime()).toBe(INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
  });

  it('tepat pada expiresAt dianggap kedaluwarsa', () => {
    expect(invitationStatus(baseInvitation, baseInvitation.expiresAt)).toBe('EXPIRED');
    expect(isInvitationAcceptable(baseInvitation, baseInvitation.expiresAt)).toBe(false);
  });
});

describe('status undangan', () => {
  it('PENDING sebelum kedaluwarsa', () => {
    expect(invitationStatus(baseInvitation, NOW)).toBe('PENDING');
    expect(isInvitationAcceptable(baseInvitation, NOW)).toBe(true);
  });

  it('EXPIRED setelah expiresAt', () => {
    const after = new Date(baseInvitation.expiresAt.getTime() + 1);
    expect(invitationStatus(baseInvitation, after)).toBe('EXPIRED');
    expect(isInvitationAcceptable(baseInvitation, after)).toBe(false);
  });

  it('ACCEPTED dan REVOKED tidak dapat diterima lagi', () => {
    const accepted: InvitationTimestamps = { ...baseInvitation, acceptedAt: NOW };
    const revoked: InvitationTimestamps = { ...baseInvitation, revokedAt: NOW };
    expect(invitationStatus(accepted, NOW)).toBe('ACCEPTED');
    expect(invitationStatus(revoked, NOW)).toBe('REVOKED');
    expect(isInvitationAcceptable(accepted, NOW)).toBe(false);
    expect(isInvitationAcceptable(revoked, NOW)).toBe(false);
  });

  it('accepted menang atas revoked/expired untuk status akhir', () => {
    const acceptedThenExpired: InvitationTimestamps = {
      expiresAt: new Date('2020-01-01T00:00:00.000Z'),
      acceptedAt: NOW,
      revokedAt: NOW,
    };
    expect(invitationStatus(acceptedThenExpired, NOW)).toBe('ACCEPTED');
  });

  it('isInvitationActive mencerminkan partial unique index (belum accepted & belum revoked)', () => {
    expect(isInvitationActive(baseInvitation)).toBe(true);
    const expired = { ...baseInvitation, expiresAt: new Date('2020-01-01T00:00:00.000Z') };
    expect(isInvitationActive(expired)).toBe(true);
    expect(isInvitationActive({ ...baseInvitation, acceptedAt: NOW })).toBe(false);
    expect(isInvitationActive({ ...baseInvitation, revokedAt: NOW })).toBe(false);
  });
});

describe('hanya ADMIN tim yang sama yang boleh mengundang', () => {
  it('ADMIN tim A diizinkan', () => {
    expect(assertInviter(adminTeamA, 'team-a')).toBe(adminTeamA);
  });

  it('MEMBER tim A ditolak', () => {
    expect(() => assertInviter(memberTeamA, 'team-a')).toThrow(/hanya admin tim/i);
  });

  it('ADMIN tim B ditolak untuk tim A', () => {
    expect(() => assertInviter(adminTeamB, 'team-a')).toThrow(/di luar tim/i);
  });

  it('tanpa keanggotaan ditolak', () => {
    expect(() => assertInviter(null, 'team-a')).toThrow();
  });
});

describe('prepareInvitation: token disimpan sebagai hash, email lowercase', () => {
  it('membentuk draft dengan email lowercase dan tokenHash SHA-256', () => {
    const token = generateToken();
    const tokenHash = hashToken(token);
    const draft = prepareInvitation({
      teamId: 'team-a',
      email: '  Calon.Anggota@Example.COM ',
      role: 'MEMBER',
      tokenHash,
      invitedById: 'u-1',
      now: NOW,
    });

    expect(draft.email).toBe('calon.anggota@example.com');
    expect(draft.tokenHash).toBe(tokenHash);
    expect(draft.tokenHash).not.toBe(token);
    expect(draft.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(draft.expiresAt.toISOString()).toBe('2027-01-07T10:00:00.000Z');
    expect(draft.role).toBe('MEMBER');
  });

  it('menolak token plaintext yang dikirim sebagai tokenHash', () => {
    const token = generateToken();
    expect(() =>
      prepareInvitation({
        teamId: 'team-a',
        email: 'calon@example.com',
        role: 'MEMBER',
        tokenHash: token,
        invitedById: 'u-1',
        now: NOW,
      }),
    ).toThrow(InvalidInvitationError);
  });

  it('menolak hash dengan format salah (bukan 64 hex lowercase)', () => {
    for (const badHash of ['', 'abc', 'A'.repeat(64), 'g'.repeat(64), 'a'.repeat(63)]) {
      expect(() =>
        prepareInvitation({
          teamId: 'team-a',
          email: 'calon@example.com',
          role: 'ADMIN',
          tokenHash: badHash,
          invitedById: 'u-1',
          now: NOW,
        }),
      ).toThrow(InvalidInvitationError);
    }
  });
});

describe('tautan dan format token undangan', () => {
  it('menaruh token di fragmen URL agar tidak terkirim ke server', () => {
    const token = generateToken();
    const url = buildInvitationUrl('https://pm.example.com/', token);
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/undangan');
    expect(parsed.search).toBe('');
    expect(parsed.hash).toBe(`#token=${token}`);
    expect(buildInvitationUrl('http://localhost:3000///', token)).toBe(
      `http://localhost:3000/undangan#token=${token}`,
    );
  });

  it('memvalidasi format token base64url 32–128 karakter', () => {
    const token = generateToken();
    expect(token).toHaveLength(43);
    expect(isValidInvitationTokenFormat(token)).toBe(true);
    expect(isValidInvitationTokenFormat('a'.repeat(32))).toBe(true);
    expect(isValidInvitationTokenFormat('a'.repeat(128))).toBe(true);
    expect(isValidInvitationTokenFormat('a'.repeat(31))).toBe(false);
    expect(isValidInvitationTokenFormat('a'.repeat(129))).toBe(false);
    expect(isValidInvitationTokenFormat('token dengan spasi'.padEnd(32, 'x'))).toBe(false);
    expect(isValidInvitationTokenFormat(`${token}\n`)).toBe(false);
    expect(isValidInvitationTokenFormat('')).toBe(false);
  });
});

describe('validasi input buat undangan', () => {
  it('menerima email dan peran valid, lalu menormalkan email', () => {
    expect(validateInvitationCreate({ email: '  Calon@Example.COM ', role: 'MEMBER' })).toEqual({
      ok: true,
      value: { email: 'calon@example.com', role: 'MEMBER' },
    });
    expect(validateInvitationCreate({ email: 'admin@example.com', role: 'ADMIN' })).toEqual({
      ok: true,
      value: { email: 'admin@example.com', role: 'ADMIN' },
    });
  });

  it('menolak email kosong, format salah, dan peran di luar ADMIN/MEMBER', () => {
    expect(validateInvitationCreate({ email: '   ', role: 'MEMBER' })).toEqual({
      ok: false,
      fields: { email: 'Email wajib diisi.' },
    });
    expect(validateInvitationCreate({ email: 'bukan-email', role: 'MEMBER' })).toEqual({
      ok: false,
      fields: { email: 'Format email tidak valid.' },
    });
    expect(validateInvitationCreate({ email: 'a@example.com', role: 'OWNER' })).toEqual({
      ok: false,
      fields: { role: 'Peran harus Admin atau Anggota.' },
    });
    expect(validateInvitationCreate({})).toEqual({
      ok: false,
      fields: { email: 'Email wajib diisi.', role: 'Peran harus Admin atau Anggota.' },
    });
    expect(validateInvitationCreate({ email: 123, role: null })).toEqual({
      ok: false,
      fields: { email: 'Email wajib diisi.', role: 'Peran harus Admin atau Anggota.' },
    });
  });
});

describe('readInvitationToken', () => {
  it('mengembalikan token valid setelah trim', () => {
    const token = generateToken();
    expect(readInvitationToken({ token: `  ${token}  ` })).toBe(token);
  });

  it('mengembalikan null untuk token hilang, bukan string, atau format salah', () => {
    expect(readInvitationToken({})).toBeNull();
    expect(readInvitationToken({ token: 123 })).toBeNull();
    expect(readInvitationToken({ token: 'pendek' })).toBeNull();
    expect(readInvitationToken({ token: '../etc/passwd' })).toBeNull();
  });
});
