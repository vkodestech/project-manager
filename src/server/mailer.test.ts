import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { buildTeamInvitationMessage } from './mailer';

describe('buildTeamInvitationMessage', () => {
  const expiresAt = new Date('2027-01-07T10:00:00.000Z');

  it('builds the subject and invitation link with the token in the fragment', () => {
    const token = 'A'.repeat(43);
    const message = buildTeamInvitationMessage({
      to: 'candidate@example.com',
      teamName: 'Alpha Studio',
      inviterName: 'Demo Admin',
      role: 'ADMIN',
      inviteUrl: `http://localhost:3000/invitation#token=${token}`,
      expiresAt,
    });

    expect(message.to).toBe('candidate@example.com');
    expect(message.subject).toBe('Invitation to join Alpha Studio on Project Manager');
    expect(message.text).toContain(`http://localhost:3000/invitation#token=${token}`);
    expect(message.text).toContain('as Admin');
    expect(message.text).toContain('can only be used once');
    expect(message.html).toContain(`href="http://localhost:3000/invitation#token=${token}"`);
    expect(message.html).toContain('as <strong>Admin</strong>');
    expect(message.text).toMatch(/valid until 7 January 2027/);
  });

  it('avoids newlines in the subject and escapes HTML in names', () => {
    const message = buildTeamInvitationMessage({
      to: 'candidate@example.com',
      teamName: 'Team <script>alert(1)</script>\r\nBcc: evil@example.com',
      inviterName: 'Budi & "Colleague"',
      role: 'MEMBER',
      inviteUrl: 'https://pm.example.com/invitation#token=abc',
      expiresAt,
    });

    expect(message.subject).not.toMatch(/[\r\n]/);
    expect(message.html).not.toContain('<script>');
    expect(message.html).toContain('&lt;script&gt;');
    expect(message.html).toContain('Budi &amp; &quot;Colleague&quot;');
    expect(message.text).toContain('as Member');
  });
});
