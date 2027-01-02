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
  it('normalizes whitespace and letter case', () => {
    expect(normalizeEmail('  Budi.Santoso@Example.COM ')).toBe('budi.santoso@example.com');
  });

  it('rejects empty or badly formatted emails', () => {
    for (const input of ['', '   ', 'not-an-email', 'a@b', 'a b@c.com', '@example.com', 'user@.com']) {
      expect(() => normalizeEmail(input)).toThrow(InvalidEmailError);
      expect(isValidEmail(input)).toBe(false);
    }
  });

  it('rejects emails longer than 320 characters', () => {
    const tooLong = `${'a'.repeat(EMAIL_MAX_LENGTH)}@example.com`;
    expect(() => normalizeEmail(tooLong)).toThrow(InvalidEmailError);
  });
});

describe('invitation lifetime', () => {
  it(`is valid for ${INVITATION_TTL_DAYS} days from creation`, () => {
    const expiry = createInvitationExpiry(NOW);
    expect(expiry.toISOString()).toBe('2027-01-07T10:00:00.000Z');
    expect(expiry.getTime() - NOW.getTime()).toBe(INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
  });

  it('is treated as expired exactly at expiresAt', () => {
    expect(invitationStatus(baseInvitation, baseInvitation.expiresAt)).toBe('EXPIRED');
    expect(isInvitationAcceptable(baseInvitation, baseInvitation.expiresAt)).toBe(false);
  });
});

describe('invitation status', () => {
  it('PENDING before expiry', () => {
    expect(invitationStatus(baseInvitation, NOW)).toBe('PENDING');
    expect(isInvitationAcceptable(baseInvitation, NOW)).toBe(true);
  });

  it('EXPIRED after expiresAt', () => {
    const after = new Date(baseInvitation.expiresAt.getTime() + 1);
    expect(invitationStatus(baseInvitation, after)).toBe('EXPIRED');
    expect(isInvitationAcceptable(baseInvitation, after)).toBe(false);
  });

  it('ACCEPTED and REVOKED can no longer be accepted', () => {
    const accepted: InvitationTimestamps = { ...baseInvitation, acceptedAt: NOW };
    const revoked: InvitationTimestamps = { ...baseInvitation, revokedAt: NOW };
    expect(invitationStatus(accepted, NOW)).toBe('ACCEPTED');
    expect(invitationStatus(revoked, NOW)).toBe('REVOKED');
    expect(isInvitationAcceptable(accepted, NOW)).toBe(false);
    expect(isInvitationAcceptable(revoked, NOW)).toBe(false);
  });

  it('accepted wins over revoked/expired for the final status', () => {
    const acceptedThenExpired: InvitationTimestamps = {
      expiresAt: new Date('2020-01-01T00:00:00.000Z'),
      acceptedAt: NOW,
      revokedAt: NOW,
    };
    expect(invitationStatus(acceptedThenExpired, NOW)).toBe('ACCEPTED');
  });

  it('isInvitationActive mirrors the partial unique index (not accepted & not revoked)', () => {
    expect(isInvitationActive(baseInvitation)).toBe(true);
    const expired = { ...baseInvitation, expiresAt: new Date('2020-01-01T00:00:00.000Z') };
    expect(isInvitationActive(expired)).toBe(true);
    expect(isInvitationActive({ ...baseInvitation, acceptedAt: NOW })).toBe(false);
    expect(isInvitationActive({ ...baseInvitation, revokedAt: NOW })).toBe(false);
  });
});

describe('only an ADMIN of the same team may invite', () => {
  it('team A ADMIN is allowed', () => {
    expect(assertInviter(adminTeamA, 'team-a')).toBe(adminTeamA);
  });

  it('team A MEMBER is denied', () => {
    expect(() => assertInviter(memberTeamA, 'team-a')).toThrow(/only team admins/i);
  });

  it('team B ADMIN is denied for team A', () => {
    expect(() => assertInviter(adminTeamB, 'team-a')).toThrow(/outside your team/i);
  });

  it('without membership is denied', () => {
    expect(() => assertInviter(null, 'team-a')).toThrow();
  });
});

describe('prepareInvitation: token stored as hash, email lowercase', () => {
  it('builds a draft with a lowercase email and SHA-256 tokenHash', () => {
    const token = generateToken();
    const tokenHash = hashToken(token);
    const draft = prepareInvitation({
      teamId: 'team-a',
      email: '  Candidate.Member@Example.COM ',
      role: 'MEMBER',
      tokenHash,
      invitedById: 'u-1',
      now: NOW,
    });

    expect(draft.email).toBe('candidate.member@example.com');
    expect(draft.tokenHash).toBe(tokenHash);
    expect(draft.tokenHash).not.toBe(token);
    expect(draft.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(draft.expiresAt.toISOString()).toBe('2027-01-07T10:00:00.000Z');
    expect(draft.role).toBe('MEMBER');
  });

  it('rejects a plaintext token sent as tokenHash', () => {
    const token = generateToken();
    expect(() =>
      prepareInvitation({
        teamId: 'team-a',
        email: 'candidate@example.com',
        role: 'MEMBER',
        tokenHash: token,
        invitedById: 'u-1',
        now: NOW,
      }),
    ).toThrow(InvalidInvitationError);
  });

  it('rejects a badly formatted hash (not 64 lowercase hex characters)', () => {
    for (const badHash of ['', 'abc', 'A'.repeat(64), 'g'.repeat(64), 'a'.repeat(63)]) {
      expect(() =>
        prepareInvitation({
          teamId: 'team-a',
          email: 'candidate@example.com',
          role: 'ADMIN',
          tokenHash: badHash,
          invitedById: 'u-1',
          now: NOW,
        }),
      ).toThrow(InvalidInvitationError);
    }
  });
});

describe('invitation link and token format', () => {
  it('puts the token in the URL fragment so it is not sent to the server', () => {
    const token = generateToken();
    const url = buildInvitationUrl('https://pm.example.com/', token);
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/invitation');
    expect(parsed.search).toBe('');
    expect(parsed.hash).toBe(`#token=${token}`);
    expect(buildInvitationUrl('http://localhost:3000///', token)).toBe(
      `http://localhost:3000/invitation#token=${token}`,
    );
  });

  it('validates base64url token format of 32–128 characters', () => {
    const token = generateToken();
    expect(token).toHaveLength(43);
    expect(isValidInvitationTokenFormat(token)).toBe(true);
    expect(isValidInvitationTokenFormat('a'.repeat(32))).toBe(true);
    expect(isValidInvitationTokenFormat('a'.repeat(128))).toBe(true);
    expect(isValidInvitationTokenFormat('a'.repeat(31))).toBe(false);
    expect(isValidInvitationTokenFormat('a'.repeat(129))).toBe(false);
    expect(isValidInvitationTokenFormat('token with spaces'.padEnd(32, 'x'))).toBe(false);
    expect(isValidInvitationTokenFormat(`${token}\n`)).toBe(false);
    expect(isValidInvitationTokenFormat('')).toBe(false);
  });
});

describe('invitation creation input validation', () => {
  it('accepts a valid email and role, then normalizes the email', () => {
    expect(validateInvitationCreate({ email: '  Candidate@Example.COM ', role: 'MEMBER' })).toEqual({
      ok: true,
      value: { email: 'candidate@example.com', role: 'MEMBER', divisionId: null },
    });
    expect(validateInvitationCreate({ email: 'admin@example.com', role: 'ADMIN' })).toEqual({
      ok: true,
      value: { email: 'admin@example.com', role: 'ADMIN', divisionId: null },
    });
  });

  it('rejects empty email, invalid format, and roles outside ADMIN/MEMBER', () => {
    expect(validateInvitationCreate({ email: '   ', role: 'MEMBER' })).toEqual({
      ok: false,
      fields: { email: 'Email is required.' },
    });
    expect(validateInvitationCreate({ email: 'not-an-email', role: 'MEMBER' })).toEqual({
      ok: false,
      fields: { email: 'Invalid email format.' },
    });
    expect(validateInvitationCreate({ email: 'a@example.com', role: 'OWNER' })).toEqual({
      ok: false,
      fields: { role: 'Role must be Admin or Member.' },
    });
    expect(validateInvitationCreate({})).toEqual({
      ok: false,
      fields: { email: 'Email is required.', role: 'Role must be Admin or Member.' },
    });
    expect(validateInvitationCreate({ email: 123, role: null })).toEqual({
      ok: false,
      fields: { email: 'Email is required.', role: 'Role must be Admin or Member.' },
    });
  });
});

describe('readInvitationToken', () => {
  it('returns a valid token after trimming', () => {
    const token = generateToken();
    expect(readInvitationToken({ token: `  ${token}  ` })).toBe(token);
  });

  it('returns null for missing, non-string, or badly formatted tokens', () => {
    expect(readInvitationToken({})).toBeNull();
    expect(readInvitationToken({ token: 123 })).toBeNull();
    expect(readInvitationToken({ token: 'short' })).toBeNull();
    expect(readInvitationToken({ token: '../etc/passwd' })).toBeNull();
  });
});
