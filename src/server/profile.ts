import 'server-only';
import { prisma } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/password';
import { hashToken } from '@/domain/tokens';
import type { PasswordChangeInput, ProfileUpdateInput } from '@/domain/profile';
import { errorCodeOf } from './logger';

export interface PublicUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

export type UpdateProfileResult =
  | { readonly ok: true; readonly user: PublicUser }
  | { readonly ok: false; readonly code: 'EMAIL_TAKEN' };

/** Update the signed-in user's display name and email (email stored lowercase). */
export async function updateProfile(
  userId: string,
  input: ProfileUpdateInput,
): Promise<UpdateProfileResult> {
  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { name: input.name, email: input.email },
      select: { id: true, name: true, email: true },
    });
    return { ok: true, user };
  } catch (error) {
    if (errorCodeOf(error) === 'P2002') return { ok: false, code: 'EMAIL_TAKEN' };
    throw error;
  }
}

export type ChangePasswordResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: 'INVALID_CURRENT_PASSWORD' };

/**
 * Verify the current password, save the new hash, and revoke all other active
 * sessions for the user. The current session (identified by its cookie token)
 * stays valid so the user does not lose their place.
 */
export async function changePassword(
  userId: string,
  input: PasswordChangeInput,
  currentSessionToken: string | null,
): Promise<ChangePasswordResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  const valid = await verifyPassword(user?.passwordHash ?? null, input.currentPassword);
  if (!valid) return { ok: false, code: 'INVALID_CURRENT_PASSWORD' };

  const passwordHash = await hashPassword(input.newPassword);
  const now = new Date();
  const currentTokenHash = currentSessionToken ? hashToken(currentSessionToken) : null;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await tx.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
      },
      data: { revokedAt: now },
    });
  });

  return { ok: true };
}
