import type { Metadata } from 'next';
import Link from 'next/link';
import { BuatTimAwal } from '@/components/proyek/buat-tim-awal';
import { DaftarProyek } from '@/components/proyek/proyek-client';
import { PilihTimAktif } from '@/components/shell/pilih-tim-aktif';
import { listProjects } from '@/server/projects';
import { requireUser } from '@/server/auth';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Proyek',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly searchParams: Promise<{ readonly arsip?: string }>;
}

export default async function ProyekPage({ searchParams }: Props) {
  const user = await requireUser();
  const [context, params] = await Promise.all([getWorkspaceContext(user.id), searchParams]);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-kepala">
            <div className="page-judul">
              <p className="eyebrow">Mulai</p>
              <h1>Pilih tim aktif</h1>
              <p className="page-sub">
                Tim aktif yang tersimpan di perangkat ini sudah tidak tersedia. Pilih tim yang
                masih Anda ikuti untuk melihat proyeknya.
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
            <p className="eyebrow">Mulai</p>
            <h1>Buat tim pertama Anda</h1>
            <p className="page-sub">
              Proyek dan tugas selalu berada di dalam satu tim. Beri nama tim Anda untuk mulai
              mengelola proyek; Anda otomatis menjadi admin tim ini dan dapat mengundang anggota
              lain nanti.
            </p>
          </div>
        </header>
        <div className="kartu">
          <BuatTimAwal />
        </div>
      </div>
    );
  }

  const role = context.activeTeam.role;
  // Filter arsip hanya untuk ADMIN; MEMBER yang menempelkan ?arsip=1 tetap melihat daftar aktif.
  const arsip = params.arsip === '1' && role === 'ADMIN';
  const projects = await listProjects(context.activeTeam.teamId, { archived: arsip });

  return (
    <div className="page">
      <header className="page-kepala">
        <div className="page-judul">
          <p className="eyebrow">{context.activeTeam.teamName}</p>
          <h1>Proyek</h1>
          <p className="page-sub">
            {role === 'ADMIN'
              ? 'Kelola proyek tim: buat, ubah, arsipkan, dan buka Board tiap proyek.'
              : 'Lihat proyek aktif tim dan buka Board untuk mengelola tugas.'}
          </p>
        </div>
        <div className="page-aksi">
          <Link href="/board" className="tombol">
            Buka Board
          </Link>
        </div>
      </header>

      <DaftarProyek
        projects={projects}
        role={role}
        arsip={arsip}
        teamName={context.activeTeam.teamName}
      />
    </div>
  );
}
