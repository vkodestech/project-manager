import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { firstParam, safeNextPath } from '@/lib/safe-next';
import { getCurrentUser } from '@/server/auth';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Masuk',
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
    notice = 'Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.';
  } else if (status === 'logout') {
    notice = 'Anda telah keluar. Sesi Anda sudah dicabut.';
  }

  return <LoginForm notice={notice} next={next} />;
}
