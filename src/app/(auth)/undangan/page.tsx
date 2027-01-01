import type { Metadata } from 'next';
import { getCurrentUser } from '@/server/auth';
import { TerimaUndangan } from './terima-undangan';

export const metadata: Metadata = {
  title: 'Undangan',
};

export default async function UndanganPage() {
  const user = await getCurrentUser();
  return <TerimaUndangan currentEmail={user?.email ?? null} />;
}
