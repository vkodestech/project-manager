import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { firstParam, safeNextPath } from '@/lib/safe-next';
import { getCurrentUser } from '@/server/auth';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Create account',
};

type RegisterPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  const user = await getCurrentUser();
  if (user) redirect(next ?? '/');
  return <RegisterForm next={next} />;
}
