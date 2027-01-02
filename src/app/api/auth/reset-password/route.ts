import { prisma } from '@/lib/db';
import { validateResetPassword } from '@/domain/auth';
import { hashToken } from '@/domain/tokens';
import { hashPassword } from '@/lib/password';
import { clearSessionCookie } from '@/server/auth';
import {
  isSameOriginRequest,
  jsonError,
  jsonOk,
  readJsonBody,
  rejectCsrf,
  withApi,
} from '@/server/http';
import { logEvent } from '@/server/logger';

export const runtime = 'nodejs';

const INVALID_TOKEN_MESSAGE =
  'The password reset link is invalid, has already been used, or has expired. Please request a new one.';

class ResetTokenRejectedError extends Error {
  constructor() {
    super('reset_token_rejected');
    this.name = 'ResetTokenRejectedError';
  }
}

export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateResetPassword(body);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Please check your new password details.', {
        fields: parsed.fields,
      });
    }
    const { token, password } = parsed.value;

    const passwordHash = await hashPassword(password);
    const tokenHash = hashToken(token);
    const now = new Date();

    try {
      await prisma.$transaction(async (tx) => {
        const record = await tx.passwordResetToken.findUnique({
          where: { tokenHash },
          select: { id: true, userId: true, usedAt: true, expiresAt: true },
        });
        if (!record || record.usedAt !== null || record.expiresAt.getTime() <= now.getTime()) {
          throw new ResetTokenRejectedError();
        }
        // Claim the token atomically: only one request can update usedAt.
        const claimed = await tx.passwordResetToken.updateMany({
          where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        });
        if (claimed.count !== 1) throw new ResetTokenRejectedError();

        await tx.user.update({
          where: { id: record.userId },
          data: { passwordHash },
        });
        // Revoke all active sessions for the user after the password is successfully changed.
        await tx.session.updateMany({
          where: { userId: record.userId, revokedAt: null },
          data: { revokedAt: now },
        });
      });
    } catch (error) {
      if (error instanceof ResetTokenRejectedError) {
        logEvent('warn', 'auth.password_reset.rejected', { requestId });
        return jsonError(400, 'INVALID_RESET_TOKEN', INVALID_TOKEN_MESSAGE);
      }
      throw error;
    }

    const response = jsonOk({
      message: 'Your password has been changed. Please sign in with your new password.',
      redirectTo: '/login?status=reset',
    });
    clearSessionCookie(response);
    logEvent('info', 'auth.password_reset.completed', { requestId });
    return response;
  });
}
