import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isValidSessionTokenFormat, SESSION_TTL_MS } from '@/domain/auth';
import { generateToken, hashToken } from '@/domain/tokens';

export const SESSION_COOKIE_NAME = 'pm_session';

export interface AuthUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

function baseCookieOptions() {
  return {
    httpOnly: true,
    // Production requires HTTPS; in local development (http://localhost) Secure
    // is disabled so the cookie is still sent.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
}

export async function createSession(
  userId: string,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await prisma.session.create({ data: { userId, tokenHash, expiresAt, createdAt: now } });
  return { token, expiresAt };
}

export function setSessionCookie(response: NextResponse, token: string, expiresAt: Date): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    expires: expiresAt,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    ...baseCookieOptions(),
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function getUserBySessionToken(token: string, now: Date = new Date()): Promise<AuthUser | null> {
  if (!isValidSessionTokenFormat(token)) return null;
  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: {
      revokedAt: true,
      expiresAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });
  if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= now.getTime()) {
    return null;
  }
  return session.user;
}

export async function revokeSessionByToken(token: string, now: Date = new Date()): Promise<void> {
  if (!isValidSessionTokenFormat(token)) return;
  const tokenHash = hashToken(token);
  await prisma.session.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: now },
  });
}

export async function getCurrentSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}

/** Read the user from the session cookie (validated against the database, not just a cookie check). */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getCurrentSessionToken();
  if (!token) return null;
  return getUserBySessionToken(token);
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}
