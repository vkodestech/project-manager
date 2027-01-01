import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { buildTeamInvitationMessage } from './mailer';

describe('buildTeamInvitationMessage', () => {
  const expiresAt = new Date('2027-01-07T10:00:00.000Z');

  it('menyusun subjek dan tautan undangan dengan token di fragmen', () => {
    const token = 'A'.repeat(43);
    const message = buildTeamInvitationMessage({
      to: 'calon@example.com',
      teamName: 'Alpha Studio',
      inviterName: 'Admin Demo',
      role: 'ADMIN',
      inviteUrl: `http://localhost:3000/undangan#token=${token}`,
      expiresAt,
    });

    expect(message.to).toBe('calon@example.com');
    expect(message.subject).toBe('Undangan bergabung dengan Alpha Studio di Project Manager');
    expect(message.text).toContain(`http://localhost:3000/undangan#token=${token}`);
    expect(message.text).toContain('sebagai Admin');
    expect(message.text).toContain('hanya dapat digunakan satu kali');
    expect(message.html).toContain(`href="http://localhost:3000/undangan#token=${token}"`);
    expect(message.html).toContain('sebagai <strong>Admin</strong>');
    expect(message.text).toMatch(/berlaku sampai 7 Januari 2027/);
  });

  it('menghindari baris baru di subjek dan meng-escape HTML pada nama', () => {
    const message = buildTeamInvitationMessage({
      to: 'calon@example.com',
      teamName: 'Tim <script>alert(1)</script>\r\nBcc: evil@example.com',
      inviterName: 'Budi & "Rekan"',
      role: 'MEMBER',
      inviteUrl: 'https://pm.example.com/undangan#token=abc',
      expiresAt,
    });

    expect(message.subject).not.toMatch(/[\r\n]/);
    expect(message.html).not.toContain('<script>');
    expect(message.html).toContain('&lt;script&gt;');
    expect(message.html).toContain('Budi &amp; &quot;Rekan&quot;');
    expect(message.text).toContain('sebagai Anggota');
  });
});
