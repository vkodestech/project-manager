'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/dialog';
import { Ikon } from '@/components/icons';
import { kelas, tanggal } from '@/lib/format';
import {
  CABANG,
  DEPARTEMEN,
  JENIS_KERJA,
  STATUS_KARYAWAN,
  type Cabang,
  type Departemen,
  type JenisKerja,
  type Karyawan,
  type StatusKaryawan,
} from '@/data/employees';

export type ModeForm = { jenis: 'tambah' } | { jenis: 'ubah'; id: string };

type FormKaryawan = {
  nama: string;
  email: string;
  posisi: string;
  departemen: Departemen;
  cabang: Cabang;
  jenis: JenisKerja;
  status: StatusKaryawan;
  bergabung: string;
  gaji: string;
};

type Galat = Partial<Record<keyof FormKaryawan, string>>;

const TANGGAL_MAKS = '2026-12-21';
const FORM_KOSONG: FormKaryawan = {
  nama: '',
  email: '',
  posisi: '',
  departemen: 'Teknologi',
  cabang: 'Jakarta',
  jenis: 'Tetap',
  status: 'Aktif',
  bergabung: TANGGAL_MAKS,
  gaji: '8000000',
};

export function FormKaryawanDialog({
  buka,
  tutup,
  mode,
  awal,
  daftar,
  onSimpan,
}: {
  buka: boolean;
  tutup: () => void;
  mode: ModeForm;
  awal: Karyawan | null;
  daftar: Karyawan[];
  onSimpan: (data: Omit<Karyawan, 'id' | 'kehadiran'>) => void;
}) {
  const [form, setForm] = useState<FormKaryawan>(FORM_KOSONG);
  const [galat, setGalat] = useState<Galat>({});
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    if (!buka) return;
    if (mode.jenis === 'ubah' && awal) {
      setForm({
        nama: awal.nama,
        email: awal.email,
        posisi: awal.posisi,
        departemen: awal.departemen,
        cabang: awal.cabang,
        jenis: awal.jenis,
        status: awal.status,
        bergabung: awal.bergabung,
        gaji: String(awal.gaji),
      });
    } else {
      setForm({ ...FORM_KOSONG });
    }
    setGalat({});
    setMenyimpan(false);
    const t = window.setTimeout(() => document.getElementById('f-nama')?.focus(), 90);
    return () => window.clearTimeout(t);
  }, [buka, mode, awal]);

  function ubah<K extends keyof FormKaryawan>(kunci: K, nilai: FormKaryawan[K]) {
    setForm((f) => ({ ...f, [kunci]: nilai }));
    if (galat[kunci]) setGalat((g) => ({ ...g, [kunci]: undefined }));
  }

  const jumlahGalat = Object.values(galat).filter(Boolean).length;

  const periksa = (): Galat => {
    const e: Galat = {};
    const nama = form.nama.trim();
    const email = form.email.trim().toLowerCase();
    const posisi = form.posisi.trim();
    if (!nama) e.nama = 'Nama lengkap wajib diisi.';
    else if (nama.length < 3) e.nama = 'Nama minimal 3 karakter.';
    if (!email) e.email = 'Email wajib diisi.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Format email belum benar. Contoh: nama@nusantara.co.id.';
    else if (daftar.some((k) => k.email.toLowerCase() === email && (mode.jenis === 'tambah' || k.id !== mode.id))) {
      e.email = 'Email ini sudah dipakai karyawan lain.';
    }
    if (!posisi) e.posisi = 'Posisi atau jabatan wajib diisi.';
    if (!form.bergabung) e.bergabung = 'Tanggal bergabung wajib diisi.';
    else if (form.bergabung > TANGGAL_MAKS) e.bergabung = `Tanggal tidak boleh melewati ${tanggal(TANGGAL_MAKS, 'panjang')} (tanggal demo).`;
    const gaji = Number(form.gaji);
    if (!Number.isFinite(gaji) || gaji < 1_000_000) e.gaji = 'Masukkan gaji pokok minimal Rp1.000.000.';
    else if (gaji > 500_000_000) e.gaji = 'Gaji pokok maksimal Rp500.000.000.';
    return e;
  };

  const simpan = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (menyimpan) return;
    const e = periksa();
    setGalat(e);
    const urutan: Array<keyof FormKaryawan> = ['nama', 'email', 'posisi', 'bergabung', 'gaji'];
    const pertama = urutan.find((k) => e[k]);
    if (pertama) {
      window.setTimeout(() => document.getElementById(`f-${pertama}`)?.focus(), 0);
      return;
    }
    setMenyimpan(true);
    window.setTimeout(() => {
      onSimpan({
        nama: form.nama.trim(),
        email: form.email.trim().toLowerCase(),
        posisi: form.posisi.trim(),
        departemen: form.departemen,
        cabang: form.cabang,
        jenis: form.jenis,
        status: form.status,
        bergabung: form.bergabung,
        gaji: Math.round(Number(form.gaji)),
      });
      setMenyimpan(false);
    }, 520);
  };

  return (
    <Dialog
      buka={buka}
      tutup={() => {
        if (!menyimpan) tutup();
      }}
      judul={mode.jenis === 'tambah' ? 'Tambah karyawan' : 'Ubah data karyawan'}
      deskripsi={mode.jenis === 'tambah' ? 'Lengkapi data dasar. Karyawan baru akan muncul di halaman pertama.' : `Perbarui informasi untuk ${awal?.nama ?? 'karyawan'}.`}
      labelAtas="Data karyawan"
      ukuran="lg"
      kaki={
        <>
          <p className="form-wajib"><span aria-hidden="true">*</span> Wajib diisi</p>
          <div className="dlg-kaki-aksi">
            <button type="button" className="tombol" onClick={tutup} disabled={menyimpan}>
              Batal
            </button>
            <button type="submit" form="form-karyawan" className="tombol tombol-utama" disabled={menyimpan} aria-busy={menyimpan}>
              {menyimpan ? (
                <><Ikon nama="refresh" ukuran={16} className="memutar" />Menyimpan…</>
              ) : (
                <><Ikon nama={mode.jenis === 'tambah' ? 'plus' : 'check'} ukuran={16} />{mode.jenis === 'tambah' ? 'Tambah karyawan' : 'Simpan perubahan'}</>
              )}
            </button>
          </div>
        </>
      }
    >
      <form id="form-karyawan" className="form" onSubmit={simpan} noValidate>
        {jumlahGalat > 0 && (
          <div className="form-alert" role="alert">
            <Ikon nama="alert" ukuran={17} />
            <span>Periksa {jumlahGalat} kolom yang ditandai di bawah.</span>
          </div>
        )}

        <div className={kelas('bidang', galat.nama && 'galat')}>
          <label htmlFor="f-nama">Nama lengkap <span aria-hidden="true">*</span></label>
          <input
            id="f-nama"
            className="isian"
            value={form.nama}
            onChange={(e) => ubah('nama', e.target.value)}
            placeholder="Contoh: Andini Kusuma"
            autoComplete="off"
            aria-invalid={!!galat.nama}
            aria-describedby={galat.nama ? 'g-nama' : undefined}
            required
          />
          {galat.nama && <p className="galat-teks" id="g-nama"><Ikon nama="alert" ukuran={13} />{galat.nama}</p>}
        </div>

        <div className={kelas('bidang', galat.email && 'galat')}>
          <label htmlFor="f-email">Email kantor <span aria-hidden="true">*</span></label>
          <input
            id="f-email"
            className="isian"
            type="email"
            value={form.email}
            onChange={(e) => ubah('email', e.target.value)}
            placeholder="nama@nusantara.co.id"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!galat.email}
            aria-describedby={galat.email ? 'g-email' : 'h-email'}
            required
          />
          {galat.email ? (
            <p className="galat-teks" id="g-email"><Ikon nama="alert" ukuran={13} />{galat.email}</p>
          ) : (
            <p className="bantuan-teks" id="h-email">Dipakai untuk masuk dan menerima notifikasi.</p>
          )}
        </div>

        <div className={kelas('bidang', galat.posisi && 'galat')}>
          <label htmlFor="f-posisi">Posisi / jabatan <span aria-hidden="true">*</span></label>
          <input
            id="f-posisi"
            className="isian"
            value={form.posisi}
            onChange={(e) => ubah('posisi', e.target.value)}
            placeholder="Contoh: Product Designer"
            autoComplete="off"
            aria-invalid={!!galat.posisi}
            aria-describedby={galat.posisi ? 'g-posisi' : undefined}
            required
          />
          {galat.posisi && <p className="galat-teks" id="g-posisi"><Ikon nama="alert" ukuran={13} />{galat.posisi}</p>}
        </div>

        <div className="form-grid-2">
          <div className="bidang">
            <label htmlFor="f-departemen">Departemen</label>
            <div className="pilih-bungkus">
              <select id="f-departemen" className="isian" value={form.departemen} onChange={(e) => ubah('departemen', e.target.value as Departemen)}>
                {DEPARTEMEN.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
          </div>
          <div className="bidang">
            <label htmlFor="f-cabang">Cabang</label>
            <div className="pilih-bungkus">
              <select id="f-cabang" className="isian" value={form.cabang} onChange={(e) => ubah('cabang', e.target.value as Cabang)}>
                {CABANG.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
          </div>
          <div className="bidang">
            <label htmlFor="f-jenis">Jenis kerja</label>
            <div className="pilih-bungkus">
              <select id="f-jenis" className="isian" value={form.jenis} onChange={(e) => ubah('jenis', e.target.value as JenisKerja)}>
                {JENIS_KERJA.map((j) => <option key={j} value={j}>{j}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
          </div>
          <div className="bidang">
            <label htmlFor="f-status">Status</label>
            <div className="pilih-bungkus">
              <select id="f-status" className="isian" value={form.status} onChange={(e) => ubah('status', e.target.value as StatusKaryawan)}>
                {STATUS_KARYAWAN.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
          </div>
        </div>

        <div className="form-grid-2">
          <div className={kelas('bidang', galat.bergabung && 'galat')}>
            <label htmlFor="f-bergabung">Tanggal bergabung <span aria-hidden="true">*</span></label>
            <input
              id="f-bergabung"
              className="isian"
              type="date"
              value={form.bergabung}
              max={TANGGAL_MAKS}
              onChange={(e) => ubah('bergabung', e.target.value)}
              aria-invalid={!!galat.bergabung}
              aria-describedby={galat.bergabung ? 'g-bergabung' : undefined}
              required
            />
            {galat.bergabung && <p className="galat-teks" id="g-bergabung"><Ikon nama="alert" ukuran={13} />{galat.bergabung}</p>}
          </div>
          <div className={kelas('bidang', galat.gaji && 'galat')}>
            <label htmlFor="f-gaji">Gaji pokok <span aria-hidden="true">*</span></label>
            <div className="input-awalan">
              <span aria-hidden="true">Rp</span>
              <input
                id="f-gaji"
                className="isian"
                type="number"
                inputMode="numeric"
                min={1_000_000}
                step={500_000}
                value={form.gaji}
                onChange={(e) => ubah('gaji', e.target.value)}
                aria-invalid={!!galat.gaji}
                aria-describedby={galat.gaji ? 'g-gaji' : 'h-gaji'}
                required
              />
            </div>
            {galat.gaji ? (
              <p className="galat-teks" id="g-gaji"><Ikon nama="alert" ukuran={13} />{galat.gaji}</p>
            ) : (
              <p className="bantuan-teks" id="h-gaji">Gaji bulanan sebelum tunjangan dan potongan.</p>
            )}
          </div>
        </div>
      </form>
    </Dialog>
  );
}
