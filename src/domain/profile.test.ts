import { describe, expect, it } from 'vitest';
import {
  PASSWORD_CHANGE_FAILURE_WINDOW_MS,
  PASSWORD_CHANGE_MAX_FAILURES,
  validatePasswordChange,
  validateProfileUpdate,
} from './profile';

describe('profile validation', () => {
  it('trims the name, normalizes the email, and accepts a valid profile', () => {
    const result = validateProfileUpdate({
      name: '  Budi Santoso  ',
      email: '  BUDI@Example.COM ',
    });
    expect(result).toEqual({
      ok: true,
      value: { name: 'Budi Santoso', email: 'budi@example.com' },
    });
  });

  it('collects all profile errors at once', () => {
    const result = validateProfileUpdate({ name: '   ', email: 'not-an-email' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fields.name).toBe('Name is required.');
    expect(result.fields.email).toBe('Invalid email format.');
  });

  it('rejects a name over the maximum length', () => {
    const result = validateProfileUpdate({ name: 'a'.repeat(121), email: 'a@b.co' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields.name).toContain('at most 120');
  });

  it('requires the current password and validates the new password', () => {
    const missing = validatePasswordChange({ currentPassword: '', newPassword: 'short' });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.fields.currentPassword).toBe('Current password is required.');
      expect(missing.fields.newPassword).toBe('Password must be at least 8 characters.');
    }
  });

  it('rejects a new password equal to the current password', () => {
    const same = validatePasswordChange({
      currentPassword: 'same-password',
      newPassword: 'same-password',
    });
    expect(same.ok).toBe(false);
    if (!same.ok) {
      expect(same.fields.newPassword).toBe(
        'New password must be different from your current password.',
      );
    }
  });

  it('accepts a valid password change and exposes rate limit constants', () => {
    const ok = validatePasswordChange({
      currentPassword: 'old-password',
      newPassword: 'new-password',
    });
    expect(ok).toEqual({
      ok: true,
      value: { currentPassword: 'old-password', newPassword: 'new-password' },
    });
    expect(PASSWORD_CHANGE_MAX_FAILURES).toBe(5);
    expect(PASSWORD_CHANGE_FAILURE_WINDOW_MS).toBe(15 * 60 * 1000);
  });
});
