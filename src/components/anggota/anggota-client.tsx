'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/shell/dialog';
import { initials } from '@/components/shell/format';
import { Ikon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';
import type { TeamRole } from '@/domain/teams';
import { deleteJson, patchJson, postJson } from '@/lib/http-client';

export interface AnggotaMember {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: TeamRole;
}

export interface AnggotaInvitation {
  readonly id: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  readonly expiresAt: string;
  readonly createdAt: string;
}

interface Props {
  readonly teamName: string;
  readonly currentUserId: string;
  readonly role: TeamRole;
  readonly members: readonly AnggotaMember[];
  readonly invitations: readonly AnggotaInvitation[];
}

const PERAN_LABEL: Record<TeamRole, string> = {
  ADMIN: 'Admin',
  MEMBER: 'Anggota',
};

function formatTanggal(iso: string): string {
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(tanggal);
}

export function KelolaAnggota({
  teamName,
  currentUserId,
  role,
  members,
  invitations,
}: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const admin = role === 'ADMIN';
  const adminCount = members.filter((member) => member.role === 'ADMIN').length;
  const adminTerakhir = role === 'ADMIN' && adminCount <= 1;

  const [sibuk, setSibuk] = useState<string | null>(null);
  const [aksiGalat, setAksiGalat] = useState<string | null>(null);
  const [undangPeringatan, setUndangPeringatan] = useState<string | null>(null);

  const [undangBuka, setUndangBuka] = useState(false);
  const [email, setEmail] = useState('');
  const [peran, setPeran] = useState<TeamRole>('MEMBER');
  const [undangFieldErrors, setUndangFieldErrors] = useState<Record<string, string>>({});
  const [undangGalat, setUndangGalat] = useState<string | null>(null);
  const [undangPending, setUndangPending] = useState(false);

  const [targetHapus, setTargetHapus] = useState<AnggotaMember | null>(null);
  const [hapusGalat, setHapusGalat] = useState<string | null>(null);
  const [hapusPending, setHapusPending] = useState(false);

  const [targetBatal, setTargetBatal] = useState<AnggotaInvitation | null>(null);
  const [batalGalat, setBatalGalat] = useState<string | null>(null);
  const [batalPending, setBatalPending] = useState(false);

  const [keluarBuka, setKeluarBuka] = useState(false);
  const [keluarGalat, setKeluarGalat] = useState<string | null>(null);
  const [keluarPending, setKeluarPending] = useState(false);

  function bukaUndang() {
    setEmail('');
    setPeran('MEMBER');
    setUndangFieldErrors({});
    setUndangGalat(null);
    setUndangPeringatan(null);
    setUndangBuka(true);
  }

  function tutupUndang() {
    if (undangPending) return;
    setUndangBuka(false);
  }

  async function kirimUndangan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (undangPending) return;
    setUndangPending(true);
    setUndangFieldErrors({});
    setUndangGalat(null);

    const result = await postJson<{ invitation: AnggotaInvitation; emailSent: boolean }>(
      '/api/teams/invitations',
      { email, role: peran },
    );
    setUndangPending(false);
    if (!result.ok) {
      if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        setUndangFieldErrors(result.error.fields);
      } else {
        setUndangGalat(result.error.message ?? 'Gagal mengirim undangan. Coba lagi.');
      }
      return;
    }

    const target = result.data.invitation.email;
    setUndangBuka(false);
    if (result.data.emailSent) {
      setUndangPeringatan(null);
      announce(`Undangan dikirim ke ${target}.`);
    } else {
      setUndangPeringatan(
        `Undangan untuk ${target} tersimpan, tetapi email gagal dikirim. Gunakan Kirim ulang setelah konfigurasi email diperbaiki.`,
      );
      announce(`Undangan untuk ${target} tersimpan, tetapi email gagal dikirim.`);
    }
    router.refresh();
  }

  async function ubahPeran(member: AnggotaMember, peranBaru: TeamRole) {
    if (sibuk) return;
    setSibuk(`peran:${member.userId}`);
    setAksiGalat(null);
    const result = await patchJson<{ member: { userId: string; role: TeamRole } }>(
      `/api/teams/members/${member.userId}`,
      { role: peranBaru },
    );
    setSibuk(null);
    if (!result.ok) {
      setAksiGalat(result.error.message ?? 'Gagal mengubah peran anggota. Coba lagi.');
      return;
    }
    announce(`Peran ${member.name} diubah menjadi ${PERAN_LABEL[peranBaru]}.`);
    router.refresh();
  }

  function bukaHapus(member: AnggotaMember) {
    setTargetHapus(member);
    setHapusGalat(null);
  }

  function tutupHapus() {
    if (hapusPending) return;
    setTargetHapus(null);
  }

  async function hapusAnggota() {
    const target = targetHapus;
    if (!target || hapusPending) return;
    setHapusPending(true);
    setHapusGalat(null);
    const result = await deleteJson<{ members: AnggotaMember[]; removedUserId: string }>(
      `/api/teams/members/${target.userId}`,
    );
    setHapusPending(false);
    if (!result.ok) {
      setHapusGalat(result.error.message ?? 'Gagal menghapus anggota. Coba lagi.');
      return;
    }
    setTargetHapus(null);
    announce(`${target.name} dihapus dari tim.`);
    router.refresh();
  }

  function bukaBatal(invitation: AnggotaInvitation) {
    setTargetBatal(invitation);
    setBatalGalat(null);
  }

  function tutupBatal() {
    if (batalPending) return;
    setTargetBatal(null);
  }

  async function batalkanUndangan() {
    const target = targetBatal;
    if (!target || batalPending) return;
    setBatalPending(true);
    setBatalGalat(null);
    const result = await postJson<{ ok: boolean; id: string }>(
      `/api/teams/invitations/${target.id}/batalkan`,
      {},
    );
    setBatalPending(false);
    if (!result.ok) {
      setBatalGalat(result.error.message ?? 'Gagal membatalkan undangan. Coba lagi.');
      return;
    }
    setTargetBatal(null);
    announce(`Undangan untuk ${target.email} dibatalkan.`);
    router.refresh();
  }

  async function kirimUlang(invitation: AnggotaInvitation) {
    if (sibuk) return;
    setSibuk(`resend:${invitation.id}`);
    setAksiGalat(null);
    setUndangPeringatan(null);
    const result = await postJson<{ invitation: AnggotaInvitation; emailSent: boolean }>(
      `/api/teams/invitations/${invitation.id}/kirim-ulang`,
      {},
    );
    setSibuk(null);
    if (!result.ok) {
      setAksiGalat(result.error.message ?? 'Gagal mengirim ulang undangan. Coba lagi.');
      return;
    }
    if (result.data.emailSent) {
      announce(`Undangan untuk ${result.data.invitation.email} dikirim ulang.`);
    } else {
      setUndangPeringatan(
        `Undangan untuk ${result.data.invitation.email} diperbarui, tetapi email gagal dikirim. Coba lagi nanti.`,
      );
      announce(`Undangan untuk ${result.data.invitation.email} diperbarui, tetapi email gagal dikirim.`);
    }
    router.refresh();
  }

  function bukaKeluar() {
    if (adminTerakhir) return;
    setKeluarGalat(null);
    setKeluarBuka(true);
  }

  function tutupKeluar() {
    if (keluarPending) return;
    setKeluarBuka(false);
  }

  async function keluarTim() {
    if (keluarPending || adminTerakhir) return;
    setKeluarPending(true);
    setKeluarGalat(null);
    const result = await postJson<{ ok: boolean; nextTeamId: string | null }>(
      '/api/teams/keluar',
      {},
    );
    setKeluarPending(false);
    if (!result.ok) {
      setKeluarGalat(result.error.message ?? 'Gagal keluar dari tim. Coba lagi.');
      return;
    }
    setKeluarBuka(false);
    announce(`Anda keluar dari tim ${teamName}.`);
    router.push('/proyek');
    router.refresh();
  }

  return (
    <>
      <header className="page-kepala">
        <div className="page-judul">
          <p className="eyebrow">{teamName}</p>
          <h1>Anggota tim</h1>
          <p className="page-sub">
            {members.length} anggota · {adminCount} admin.{' '}
            {admin
              ? 'Undang anggota baru atau atur peran dan keanggotaan tim.'
              : 'Admin dapat membuat dan mengarsipkan proyek; semua anggota dapat mengelola tugas di Board.'}
          </p>
        </div>
        {admin ? (
          <div className="page-aksi">
            <button type="button" className="tombol tombol-utama" onClick={bukaUndang}>
              <Ikon nama="plus" ukuran={16} />
              Undang anggota
            </button>
          </div>
        ) : null}
      </header>

      {undangPeringatan ? (
        <div className="form-alert galat" role="alert">
          <Ikon nama="alert" ukuran={16} />
          <span>{undangPeringatan}</span>
        </div>
      ) : null}
      {aksiGalat ? (
        <div className="form-alert galat" role="alert">
          <Ikon nama="alert" ukuran={16} />
          <span>{aksiGalat}</span>
        </div>
      ) : null}

      <section className="kartu" aria-labelledby="judul-anggota">
        <div className="bagian-kepala">
          <div>
            <h2 id="judul-anggota">Daftar anggota</h2>
            <p className="catatan">
              Admin dapat mengelola proyek, anggota, dan undangan tim.
            </p>
          </div>
        </div>

        <ul className="anggota-daftar">
          {members.map((member, index) => {
            const diriSendiri = member.userId === currentUserId;
            const sibukBaris = sibuk !== null;
            return (
              <li key={member.userId} className="anggota-baris">
                <span className="av av-sm" data-tone={index % 6} aria-hidden="true">
                  {initials(member.name)}
                </span>
                <span className="anggota-teks">
                  <strong>
                    {member.name}
                    {diriSendiri ? ' (Anda)' : ''}
                  </strong>
                  <span>{member.email}</span>
                </span>
                {admin ? (
                  <>
                    <select
                      className="form-input anggota-peran"
                      aria-label={`Peran ${member.name}`}
                      value={member.role}
                      disabled={sibukBaris}
                      onChange={(event) => void ubahPeran(member, event.target.value as TeamRole)}
                    >
                      <option value="MEMBER" disabled={diriSendiri && member.role === 'ADMIN' && adminCount <= 1}>
                        Anggota
                      </option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    {!diriSendiri ? (
                      <button
                        type="button"
                        className="ikon-btn kecil"
                        aria-label={`Hapus ${member.name} dari tim`}
                        title="Hapus dari tim"
                        disabled={sibukBaris}
                        onClick={() => bukaHapus(member)}
                      >
                        <Ikon nama="trash" ukuran={16} />
                      </button>
                    ) : null}
                  </>
                ) : (
                  <span className={member.role === 'ADMIN' ? 'lencana' : 'lencana garis'}>
                    {PERAN_LABEL[member.role]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="anggota-kaki">
          {adminTerakhir ? (
            <p className="catatan" id="alasan-admin-terakhir">
              Admin terakhir tidak dapat keluar dari tim. Promosikan anggota lain menjadi admin
              terlebih dahulu.
            </p>
          ) : (
            <p className="catatan">Anda dapat keluar dari tim ini kapan saja.</p>
          )}
          <button
            type="button"
            className="tombol tombol-ghost"
            disabled={adminTerakhir || keluarPending}
            aria-describedby={adminTerakhir ? 'alasan-admin-terakhir' : undefined}
            onClick={bukaKeluar}
          >
            <Ikon nama="logout" ukuran={15} />
            Keluar dari tim
          </button>
        </div>
      </section>

      {admin ? (
        <section className="kartu" aria-labelledby="judul-undangan">
          <div className="bagian-kepala">
            <div>
              <h2 id="judul-undangan">Undangan</h2>
              <p className="catatan">
                Undangan berlaku 7 hari dan hanya dapat diterima satu kali oleh email yang dituju.
              </p>
            </div>
          </div>
          {invitations.length === 0 ? (
            <p className="catatan">Belum ada undangan aktif.</p>
          ) : (
            <ul className="anggota-daftar">
              {invitations.map((invitation, index) => (
                <li key={invitation.id} className="anggota-baris anggota-baris-undangan">
                  <span className="av av-sm" data-tone={(index + 2) % 6} aria-hidden="true">
                    {initials(invitation.email)}
                  </span>
                  <span className="anggota-teks">
                    <strong>{invitation.email}</strong>
                    <span>
                      Peran: {PERAN_LABEL[invitation.role]} · Berlaku sampai{' '}
                      {formatTanggal(invitation.expiresAt)}
                    </span>
                  </span>
                  <div className="anggota-aksi">
                    <span
                      className={
                        invitation.status === 'EXPIRED'
                          ? 'lencana peringatan'
                          : 'lencana'
                      }
                    >
                      {invitation.status === 'EXPIRED' ? 'Kedaluwarsa' : 'Menunggu'}
                    </span>
                    <button
                      type="button"
                      className="tombol tombol-kecil"
                      aria-label={`Kirim ulang undangan untuk ${invitation.email}`}
                      disabled={sibuk !== null}
                      onClick={() => void kirimUlang(invitation)}
                    >
                      <Ikon nama="refresh" ukuran={14} />
                      {sibuk === `resend:${invitation.id}` ? 'Mengirim...' : 'Kirim ulang'}
                    </button>
                    <button
                      type="button"
                      className="tombol tombol-kecil tombol-ghost"
                      aria-label={`Batalkan undangan untuk ${invitation.email}`}
                      disabled={sibuk !== null}
                      onClick={() => bukaBatal(invitation)}
                    >
                      Batalkan
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <Dialog
        buka={undangBuka}
        tutup={tutupUndang}
        judul="Undang anggota"
        deskripsi={`Kirim tautan undangan untuk bergabung dengan ${teamName}. Tautan berlaku 7 hari.`}
        labelAtas="Tim"
        ukuran="md"
        kaki={
          <>
            <button type="button" className="tombol" onClick={tutupUndang} disabled={undangPending}>
              Batal
            </button>
            <button
              type="submit"
              form="form-undang"
              className="tombol tombol-utama"
              disabled={undangPending}
            >
              {undangPending ? 'Mengirim...' : 'Kirim undangan'}
            </button>
          </>
        }
      >
        <form id="form-undang" className="form" onSubmit={kirimUndangan} noValidate>
          {undangGalat ? (
            <div className="form-alert galat" role="alert">
              <Ikon nama="alert" ukuran={16} />
              <span>{undangGalat}</span>
            </div>
          ) : null}
          <div className="form-field">
            <label className="form-label" htmlFor="undang-email">
              Email
            </label>
            <input
              id="undang-email"
              name="email"
              type="email"
              className="form-input"
              autoComplete="off"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={undangFieldErrors.email ? true : undefined}
              aria-describedby={
                undangFieldErrors.email ? 'undang-email-galat' : 'undang-email-petunjuk'
              }
            />
            {undangFieldErrors.email ? (
              <p id="undang-email-galat" className="form-error" role="alert">
                {undangFieldErrors.email}
              </p>
            ) : (
              <p id="undang-email-petunjuk" className="form-hint">
                Email tidak membedakan huruf besar dan kecil.
              </p>
            )}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="undang-peran">
              Peran
            </label>
            <select
              id="undang-peran"
              name="role"
              className="form-input"
              value={peran}
              onChange={(event) => setPeran(event.target.value as TeamRole)}
              aria-describedby="undang-peran-petunjuk"
            >
              <option value="MEMBER">Anggota</option>
              <option value="ADMIN">Admin</option>
            </select>
            <p id="undang-peran-petunjuk" className="form-hint">
              Admin dapat mengelola proyek, anggota, dan undangan tim.
            </p>
          </div>
        </form>
      </Dialog>

      <Dialog
        buka={targetHapus !== null}
        tutup={tutupHapus}
        judul={targetHapus ? `Hapus ${targetHapus.name}?` : 'Hapus anggota'}
        deskripsi={
          targetHapus
            ? `${targetHapus.email} tidak akan dapat mengakses tim ini lagi.`
            : undefined
        }
        ukuran="sm"
        kaki={
          <>
            <button type="button" className="tombol" onClick={tutupHapus} disabled={hapusPending}>
              Batal
            </button>
            <button
              type="button"
              className="tombol tombol-bahaya"
              onClick={() => void hapusAnggota()}
              disabled={hapusPending}
            >
              {hapusPending ? 'Menghapus...' : 'Hapus anggota'}
            </button>
          </>
        }
      >
        {hapusGalat ? (
          <div className="form-alert galat" role="alert">
            <Ikon nama="alert" ukuran={16} />
            <span>{hapusGalat}</span>
          </div>
        ) : (
          <p className="catatan">
            Tugas yang pernah ditugaskan kepada anggota ini tetap tersimpan di Board.
          </p>
        )}
      </Dialog>

      <Dialog
        buka={targetBatal !== null}
        tutup={tutupBatal}
        judul="Batalkan undangan?"
        deskripsi={
          targetBatal
            ? `Tautan undangan untuk ${targetBatal.email} tidak akan dapat digunakan lagi.`
            : undefined
        }
        ukuran="sm"
        kaki={
          <>
            <button type="button" className="tombol" onClick={tutupBatal} disabled={batalPending}>
              Kembali
            </button>
            <button
              type="button"
              className="tombol tombol-bahaya"
              onClick={() => void batalkanUndangan()}
              disabled={batalPending}
            >
              {batalPending ? 'Membatalkan...' : 'Batalkan undangan'}
            </button>
          </>
        }
      >
        {batalGalat ? (
          <div className="form-alert galat" role="alert">
            <Ikon nama="alert" ukuran={16} />
            <span>{batalGalat}</span>
          </div>
        ) : (
          <p className="catatan">
            Admin dapat mengirim undangan baru kapan saja setelah undangan ini dibatalkan.
          </p>
        )}
      </Dialog>

      <Dialog
        buka={keluarBuka}
        tutup={tutupKeluar}
        judul={`Keluar dari ${teamName}?`}
        deskripsi="Anda tidak akan dapat mengakses proyek dan tugas tim ini lagi sampai diundang kembali."
        ukuran="sm"
        kaki={
          <>
            <button type="button" className="tombol" onClick={tutupKeluar} disabled={keluarPending}>
              Batal
            </button>
            <button
              type="button"
              className="tombol tombol-bahaya"
              onClick={() => void keluarTim()}
              disabled={keluarPending}
            >
              {keluarPending ? 'Memproses...' : 'Keluar dari tim'}
            </button>
          </>
        }
      >
        {keluarGalat ? (
          <div className="form-alert galat" role="alert">
            <Ikon nama="alert" ukuran={16} />
            <span>{keluarGalat}</span>
          </div>
        ) : (
          <p className="catatan">
            Jika Anda anggota tim lain, tim lain tersebut akan menjadi tim aktif.
          </p>
        )}
      </Dialog>
    </>
  );
}
