import type { Metadata } from 'next';
import { getCurrentUser } from '@/server/auth';
import { AcceptInvitation } from './accept-invitation';

export const metadata: Metadata = {
  title: 'Invitation',
};

export default async function InvitationPage() {
  const user = await getCurrentUser();
  return <AcceptInvitation currentEmail={user?.email ?? null} />;
}
