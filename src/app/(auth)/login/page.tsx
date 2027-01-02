import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { firstParam, safeNextPath } from '@/lib/safe-next';
import { getCurrentUser } from '@/server/auth';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Sign in',
};

type LoginPageProps = {
  searchParams: Promise<{ status?: string | string[]; next?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  const user = await getCurrentUser();
  if (user) redirect(next ?? '/');

  const status = firstParam(params.status) ?? '';
  let notice: string | null = null;
  if (status === 'reset') {
    notice = 'Your password has been changed. Please sign in with your new password.';
  } else if (status === 'logout') {
    notice = 'You have been signed out. Your session has been revoked.';
  }

  return <LoginForm notice={notice} next={next} />;
}
