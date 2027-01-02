/**
 * Profile editing rules (pure, no I/O).
 *
 * - Name and email reuse the authentication validators (trimmed name,
 *   normalized lowercase email).
 * - Password changes require the current password and a new password that
 *   follows the same minimum/maximum rules as registration.
 */

import {
  AuthValidationError,
  PASSWORD_MAX_LENGTH,
  validateEmail,
  validateName,
  validatePassword,
  type FieldErrors,
  type ValidationResult,
} from './auth';

export const PASSWORD_CHANGE_MAX_FAILURES = 5;
export const PASSWORD_CHANGE_FAILURE_WINDOW_MS = 15 * 60 * 1000;

export interface ProfileUpdateInput {
  readonly name: string;
  readonly email: string;
}

export function validateProfileUpdate(
  input: Record<string, unknown>,
): ValidationResult<ProfileUpdateInput> {
  const fields: FieldErrors = {};
  let name = '';
  let email = '';

  try {
    name = validateName(input.name);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.name = error.message;
    else throw error;
  }
  try {
    email = validateEmail(input.email);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.email = error.message;
    else throw error;
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, email } };
}

export interface PasswordChangeInput {
  readonly currentPassword: string;
  readonly newPassword: string;
}

export function validatePasswordChange(
  input: Record<string, unknown>,
): ValidationResult<PasswordChangeInput> {
  const fields: FieldErrors = {};
  let currentPassword = '';
  let newPassword = '';

  if (typeof input.currentPassword !== 'string' || input.currentPassword.length === 0) {
    fields.currentPassword = 'Current password is required.';
  } else if (input.currentPassword.length > PASSWORD_MAX_LENGTH) {
    fields.currentPassword = `Current password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  } else {
    currentPassword = input.currentPassword;
  }

  try {
    newPassword = validatePassword(input.newPassword);
  } catch (error) {
    if (error instanceof AuthValidationError) fields.newPassword = error.message;
    else throw error;
  }

  if (
    !fields.newPassword &&
    currentPassword.length > 0 &&
    newPassword.length > 0 &&
    newPassword === currentPassword
  ) {
    fields.newPassword = 'New password must be different from your current password.';
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { currentPassword, newPassword } };
}
