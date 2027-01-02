import type { Metadata } from 'next';
import { ProfileClient } from '@/components/profile/profile-client';
import { requireUser } from '@/server/auth';

export const metadata: Metadata = {
  title: 'Profile',
};

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="page">
      <ProfileClient user={{ name: user.name, email: user.email }} />
    </div>
  );
}
