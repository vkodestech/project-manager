import type { Metadata } from 'next';
import Link from 'next/link';
import { KelolaAnggota } from '@/components/anggota/anggota-client';
import { Ikon } from '@/components/shell/icons';
import { PilihTimAktif } from '@/components/shell/pilih-tim-aktif';
import { requireUser } from '@/server/auth';
import { listTeamMembers } from '@/server/tasks';
import { listTeamInvitations } from '@/server/team-invitations';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Anggota',
};

export const dynamic = 'force-dynamic';

export default async function AnggotaPage() {
  const user = await requireUser();
  const context = await getWorkspaceContext(user.id);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-kepala">
            <div className="page-judul">
              <p className="eyebrow">Anggota</p>
              <h1>Anggota tim</h1>
              <p className="page-sub">
                Tim aktif yang tersimpan sudah tidak tersedia. Pilih tim yang masih Anda ikuti
                untuk melihat anggotanya.
              </p>
            </div>
          </header>
          <PilihTimAktif teams={context.memberships} />
        </div>
      );
    }
    return (
      <div className="page">
        <header className="page-kepala">
          <div className="page-judul">
            <p className="eyebrow">Anggota</p>
            <h1>Anggota tim</h1>
            <p className="page-sub">Anggota tim akan muncul di sini setelah Anda membuat tim.</p>
          </div>
        </header>
        <div className="kartu">
          <div className="kosong">
            <span className="kosong-ikon" aria-hidden="true">
              <Ikon nama="users" ukuran={24} />
            </span>
            <h2>Belum ada tim</h2>
            <p>Buat tim pertama Anda untuk mulai mengelola anggota dan perannya.</p>
            <Link href="/proyek" className="tombol tombol-utama">
              Ke halaman Proyek
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const team = context.activeTeam;
  const [members, invitations] = await Promise.all([
    listTeamMembers(team.teamId),
    team.role === 'ADMIN' ? listTeamInvitations(team.teamId) : Promise.resolve([]),
  ]);

  return (
    <div className="page">
      <KelolaAnggota
        teamName={team.teamName}
        currentUserId={user.id}
        role={team.role}
        members={members}
        invitations={invitations}
      />
    </div>
  );
}
