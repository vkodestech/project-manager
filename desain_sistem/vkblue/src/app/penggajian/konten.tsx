'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/dialog';
import { Ikon } from '@/components/icons';
import { useToast } from '@/components/providers';
import { Avatar, Badge, BadgeSlip, JudulBagian, Kosong, Paginasi } from '@/components/ui';
import { DEPARTEMEN, KARYAWAN, PERIODE_LABEL, type Departemen } from '@/data/employees';
import {
  CATATAN_SLIP,
  LABEL_SLIP,
  RINGKASAN_PAYROLL,
  STATUS_SLIP_AWAL,
  rincianGaji,
  type RincianGaji,
  type StatusSlip,
} from '@/data/payroll';
import { angka, kelas, rupiah, rupiahRingkas, unduhCsv, tanggal } from '@/lib/format';

const PER_HALAMAN = 8;

type BarisGaji = { k: (typeof KARYAWAN)[number]; r: RincianGaji; status: StatusSlip };

export function HalamanPenggajian() {
  const { tampil } = useToast();
  const [statusSlip, setStatusSlip] = useState<Record<string, StatusSlip>>(() =>
    Object.fromEntries(KARYAWAN.map((k) => [k.id, STATUS_SLIP_AWAL[k.id] ?? 'siap'])),
  );
  const [cari, setCari] = useState('');
  const [dept, setDept] = useState<'Semua' | Departemen>('Semua');
  const [halaman, setHalaman] = useState(1);
  const [sudahDibayar, setSudahDibayar] = useState(false);

  const [slipId, setSlipId] = useState<string | null>(null);
  const [bayarBuka, setBayarBuka] = useState(false);
  const [setuju, setSetuju] = useState(false);
  const [memproses, setMemproses] = useState(false);
  const [sukses, setSukses] = useState(false);

  useEffect(() => {
    setHalaman(1);
  }, [cari, dept]);

  const semuaBaris: BarisGaji[] = useMemo(
    () => KARYAWAN.map((k) => ({ k, r: rincianGaji(k), status: statusSlip[k.id] ?? 'siap' })),
    [statusSlip],
  );

  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return semuaBaris.filter(
      (b) =>
        (dept === 'Semua' || b.k.departemen === dept) &&
        (!q || `${b.k.nama} ${b.k.email} ${b.k.posisi} ${b.k.id}`.toLowerCase().includes(q)),
    );
  }, [semuaBaris, cari, dept]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const halamanAman = Math.min(halaman, totalHalaman);
  const mulai = (halamanAman - 1) * PER_HALAMAN;
  const baris = hasil.slice(mulai, mulai + PER_HALAMAN);
  const jumlahCek = semuaBaris.filter((b) => b.status === 'cek').length;
  const slip = slipId ? semuaBaris.find((b) => b.k.id === slipId) ?? null : null;
  const adaSaringan = cari.trim() !== '' || dept !== 'Semua';

  const langkah = [
    { judul: 'Tutup absensi', ket: 'Selesai · 20 Des 2026', status: 'selesai' },
    { judul: 'Verifikasi komponen', ket: 'Selesai · 20 Des 2026', status: 'selesai' },
    { judul: 'Persetujuan', ket: sudahDibayar ? 'Disetujui · 21 Des 2026' : 'Menunggu persetujuanmu', status: sudahDibayar ? 'selesai' : 'aktif' },
    { judul: 'Pembayaran', ket: sudahDibayar ? 'Dibayar · 21 Des 2026' : `Dijadwalkan ${RINGKASAN_PAYROLL.deadline}`, status: sudahDibayar ? 'selesai' : 'menunggu' },
  ];

  const bukaBayar = () => {
    setSetuju(false);
    setMemproses(false);
    setSukses(false);
    setBayarBuka(true);
  };

  const ekspor = () => {
    if (!hasil.length) {
      tampil('Tidak ada rincian gaji yang cocok untuk diekspor.', 'info');
      return;
    }
    unduhCsv(
      'rincian-gaji-desember-2026.csv',
      ['ID', 'Nama', 'Departemen', 'Gaji pokok', 'Tunjangan', 'Potongan', 'Gaji bersih', 'Status'],
      hasil.map((b) => [b.k.id, b.k.nama, b.k.departemen, b.r.pokok, b.r.bruto - b.r.pokok, b.r.totalPotongan, b.r.bersih, LABEL_SLIP[b.status]]),
    );
    tampil(`${hasil.length} baris rincian gaji diekspor.`);
  };

  const unduhSlip = (b: BarisGaji) => {
    unduhCsv(
      `slip-gaji-${b.k.id}-desember-2026.csv`,
      ['Komponen', 'Jumlah (Rp)'],
      [
        ['Gaji pokok', b.r.pokok],
        ['Tunjangan jabatan', b.r.tunjanganJabatan],
        ['Tunjangan transport', b.r.tunjanganTransport],
        ['Bruto', b.r.bruto],
        ['BPJS', -b.r.bpjs],
        ['PPh 21', -b.r.pph],
        ['Potongan lain', -b.r.potonganLain],
        ['Gaji bersih', b.r.bersih],
      ],
    );
    tampil(`Rincian slip gaji ${b.k.nama} diunduh.`);
  };

  const tandaiCek = (b: BarisGaji) => {
    setStatusSlip((s) => ({ ...s, [b.k.id]: 'siap' }));
    tampil(`Slip ${b.k.nama} ditandai sudah dicek.`);
  };

  const bayar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!setuju || memproses) return;
    setMemproses(true);
    window.setTimeout(() => {
      setMemproses(false);
      setSukses(true);
      setSudahDibayar(true);
      setStatusSlip((s) => Object.fromEntries(Object.keys(s).map((id) => [id, 'dibayar' as StatusSlip])));
      tampil('Pembayaran gaji Desember berhasil diproses (demo).');
    }, 900);
  };

  return (
    <div className="page">
      <div className="page-kepala">
        <div>
          <p className="eyebrow">Komponen &amp; pembayaran</p>
          <h1>Penggajian</h1>
          <p className="page-sub">Periode {PERIODE_LABEL} — periksa rincian gaji dan proses pembayaran bulanan.</p>
        </div>
        <div className="page-aksi">
          <button type="button" className="tombol" onClick={ekspor}>
            <Ikon nama="download" ukuran={17} />
            <span>Ekspor rincian</span>
          </button>
        </div>
      </div>

      <section className="payroll-atas" aria-label="Ringkasan penggajian">
        <article className="kartu kartu-payroll-utama">
          <div className="payroll-utama-atas">
            <div>
              <p className="eyebrow">Total gaji Desember</p>
              <p className="payroll-total">{rupiahRingkas(RINGKASAN_PAYROLL.totalBersih)}</p>
              <p className="payroll-sub">{angka(RINGKASAN_PAYROLL.jumlahKaryawan)} karyawan · jatuh tempo {RINGKASAN_PAYROLL.deadline}</p>
            </div>
            <span className="payroll-ikon" aria-hidden="true"><Ikon nama="wallet" ukuran={23} /></span>
          </div>
          <dl className="payroll-rincian">
            <div><dt>Gaji pokok</dt><dd>{rupiahRingkas(RINGKASAN_PAYROLL.gajiPokok)}</dd></div>
            <div><dt>Tunjangan</dt><dd>+{rupiahRingkas(RINGKASAN_PAYROLL.tunjangan)}</dd></div>
            <div><dt>Potongan</dt><dd>−{rupiahRingkas(RINGKASAN_PAYROLL.potongan)}</dd></div>
          </dl>
          <div className="payroll-aksi">
            <button type="button" className="tombol tombol-inv" onClick={bukaBayar} disabled={sudahDibayar}>
              <Ikon nama={sudahDibayar ? 'checkCircle' : 'creditCard'} ukuran={17} />
              {sudahDibayar ? 'Pembayaran selesai' : 'Jalankan pembayaran'}
            </button>
            <p className="payroll-catatan">
              <Ikon nama={sudahDibayar ? 'checkCircle' : jumlahCek > 0 ? 'alert' : 'checkCircle'} ukuran={15} />
              {sudahDibayar
                ? 'Diproses 21 Des 2026'
                : jumlahCek > 0
                  ? `${jumlahCek} slip perlu dicek sebelum dibayar`
                  : 'Semua slip siap dibayar'}
            </p>
          </div>
        </article>

        <article className="kartu kartu-siklus">
          <JudulBagian judul="Siklus penggajian" anak="Desember 2026" />
          <ol className="langkah-daftar">
            {langkah.map((l, i) => (
              <li key={l.judul} className={kelas('langkah', `langkah-${l.status}`)}>
                <span className="langkah-tanda" aria-hidden="true">
                  {l.status === 'selesai' ? <Ikon nama="check" ukuran={14} tebal={2.4} /> : i + 1}
                </span>
                <div className="langkah-teks">
                  <strong>{l.judul}</strong>
                  <span>{l.ket}</span>
                </div>
              </li>
            ))}
          </ol>
          <p className="kartu-catatan">
            <Ikon nama="info" ukuran={14} />
            Pembayaran diproses otomatis setelah disetujui pemilik workspace.
          </p>
        </article>
      </section>

      <article className="kartu kartu-tabel">
        <div className="tabel-alat">
          <label className="cari-kotak">
            <Ikon nama="search" ukuran={18} />
            <span className="sr-only">Cari karyawan di rincian gaji</span>
            <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama, posisi, atau ID…" autoComplete="off" />
            {cari && (
              <button type="button" className="cari-bersih" aria-label="Bersihkan pencarian" onClick={() => setCari('')}>
                <Ikon nama="x" ukuran={15} />
              </button>
            )}
          </label>
          <div className="filter-grup" role="group" aria-label="Saring rincian gaji">
            <div className="pilih-bungkus filter-pilih">
              <label className="sr-only" htmlFor="gaji-departemen">Departemen</label>
              <select id="gaji-departemen" className="isian" value={dept} onChange={(e) => setDept(e.target.value as 'Semua' | Departemen)}>
                <option value="Semua">Semua departemen</option>
                {DEPARTEMEN.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
            {adaSaringan && (
              <button
                type="button"
                className="tombol tombol-kecil tombol-ghost"
                onClick={() => {
                  setCari('');
                  setDept('Semua');
                }}
              >
                <Ikon nama="refresh" ukuran={14} />
                Reset
              </button>
            )}
          </div>
        </div>

        {hasil.length === 0 ? (
          <Kosong
            ikon="search"
            judul="Tidak ada rincian gaji yang cocok"
            isi="Coba kata kunci lain atau pilih semua departemen."
            aksi={
              <button
                type="button"
                className="tombol"
                onClick={() => {
                  setCari('');
                  setDept('Semua');
                }}
              >
                <Ikon nama="refresh" ukuran={15} />
                Hapus saringan
              </button>
            }
          />
        ) : (
          <>
            <div className="tabel-gulir" tabIndex={0} role="region" aria-label="Tabel rincian gaji">
              <table className="tabel tabel-gaji">
                <thead>
                  <tr>
                    <th>Karyawan</th>
                    <th>Gaji pokok</th>
                    <th>Tunjangan</th>
                    <th>Potongan</th>
                    <th>Gaji bersih</th>
                    <th>Status</th>
                    <th><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((b) => (
                    <tr key={b.k.id} className="baris-klik" onClick={() => setSlipId(b.k.id)}>
                      <td>
                        <div className="sel-orang">
                          <Avatar nama={b.k.nama} id={b.k.id} ukuran="sm" />
                          <div>
                            <strong className="sel-nama">{b.k.nama}</strong>
                            <span className="sel-kecil">{b.k.posisi}</span>
                          </div>
                        </div>
                      </td>
                      <td className="angka">{rupiah(b.r.pokok)}</td>
                      <td className="angka">{rupiah(b.r.bruto - b.r.pokok)}</td>
                      <td className="angka">−{rupiah(b.r.totalPotongan)}</td>
                      <td className="angka sel-tebal">{rupiah(b.r.bersih)}</td>
                      <td>
                        <BadgeSlip status={b.status} />
                        {CATATAN_SLIP[b.k.id] && b.status !== 'dibayar' && <span className="sel-kecil sel-catatan">Ada potongan kasbon</span>}
                      </td>
                      <td className="kolom-aksi">
                        <button
                          type="button"
                          className="tombol tombol-kecil tombol-ghost"
                          aria-label={`Lihat slip gaji ${b.k.nama}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSlipId(b.k.id);
                          }}
                        >
                          <Ikon nama="fileText" ukuran={14} />
                          <span>Slip</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="gulir-petunjuk"><Ikon nama="arrowRight" ukuran={14} />Geser tabel ke samping untuk melihat semua kolom.</p>
            <div className="tabel-kaki">
              <Paginasi
                halaman={halamanAman}
                totalHalaman={totalHalaman}
                onHalaman={setHalaman}
                info={`Menampilkan ${mulai + 1}–${Math.min(mulai + PER_HALAMAN, hasil.length)} dari ${hasil.length} karyawan contoh`}
              />
            </div>
          </>
        )}
      </article>

      <Dialog
        buka={bayarBuka}
        tutup={() => {
          if (!memproses) setBayarBuka(false);
        }}
        judul={sukses ? 'Pembayaran berhasil diproses' : 'Jalankan pembayaran gaji?'}
        deskripsi={sukses ? 'Slip gaji karyawan sudah diperbarui ke status dibayar.' : 'Periksa ringkasan berikut sebelum melanjutkan. Tindakan ini hanya simulasi.'}
        labelAtas={sukses ? 'Selesai' : 'Konfirmasi pembayaran'}
        ukuran="md"
        kaki={
          sukses ? (
            <button type="button" className="tombol tombol-utama" onClick={() => setBayarBuka(false)}>
              <Ikon nama="check" ukuran={16} />
              Selesai
            </button>
          ) : (
            <>
              <button type="button" className="tombol" onClick={() => setBayarBuka(false)} disabled={memproses}>Batal</button>
              <button type="submit" form="form-bayar" className="tombol tombol-utama" disabled={!setuju || memproses} aria-busy={memproses}>
                {memproses ? (
                  <><Ikon nama="refresh" ukuran={16} className="memutar" />Memproses…</>
                ) : (
                  <><Ikon nama="creditCard" ukuran={16} />Konfirmasi &amp; bayar</>
                )}
              </button>
            </>
          )
        }
      >
        {sukses ? (
          <div className="bayar-sukses">
            <span className="bayar-sukses-ikon" aria-hidden="true"><Ikon nama="checkCircle" ukuran={30} /></span>
            <p><strong>{rupiah(RINGKASAN_PAYROLL.totalBersih)}</strong> telah diproses untuk {angka(RINGKASAN_PAYROLL.jumlahKaryawan)} karyawan.</p>
            <dl className="bayar-ringkasan">
              <div><dt>Metode</dt><dd>Transfer bank · payroll</dd></div>
              <div><dt>Tanggal proses</dt><dd>{tanggal('2026-12-21', 'panjang')}</dd></div>
              <div><dt>Periode</dt><dd>{PERIODE_LABEL}</dd></div>
            </dl>
            <p className="bantuan-teks">Ini simulasi. Tidak ada uang sungguhan yang berpindah.</p>
          </div>
        ) : (
          <form id="form-bayar" className="form" onSubmit={bayar} noValidate>
            <dl className="bayar-ringkasan bayar-ringkasan-atas">
              <div><dt>Total dibayarkan</dt><dd className="bayar-total">{rupiah(RINGKASAN_PAYROLL.totalBersih)}</dd></div>
              <div><dt>Jumlah karyawan</dt><dd>{angka(RINGKASAN_PAYROLL.jumlahKaryawan)} orang</dd></div>
              <div><dt>Jatuh tempo</dt><dd>{RINGKASAN_PAYROLL.deadline}</dd></div>
            </dl>
            {jumlahCek > 0 && (
              <div className="form-peringatan" role="alert">
                <Ikon nama="alert" ukuran={17} />
                <span>Masih ada <strong>{jumlahCek} slip</strong> yang perlu dicek, termasuk potongan kasbon. Kamu tetap bisa melanjutkan atau menutup dialog dan memeriksanya lebih dulu.</span>
              </div>
            )}
            <label className="centang-baris">
              <input type="checkbox" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} />
              <span>Saya sudah memeriksa rincian gaji dan setuju melanjutkan pembayaran untuk periode {PERIODE_LABEL}.</span>
            </label>
          </form>
        )}
      </Dialog>

      <Dialog
        buka={!!slip}
        tutup={() => setSlipId(null)}
        judul={slip?.k.nama ?? 'Slip gaji'}
        labelAtas={`Slip gaji · ${PERIODE_LABEL}`}
        ukuran="md"
        varian="drawer"
        kaki={
          slip && (
            <>
              {slip.status === 'cek' && !sudahDibayar && (
                <button type="button" className="tombol" onClick={() => tandaiCek(slip)}>
                  <Ikon nama="checkCircle" ukuran={16} />
                  Tandai sudah dicek
                </button>
              )}
              <button type="button" className="tombol tombol-utama" onClick={() => unduhSlip(slip)}>
                <Ikon nama="download" ukuran={16} />
                Unduh rincian
              </button>
            </>
          )
        }
      >
        {slip && (
          <>
            <div className="profil-ringkas">
              <Avatar nama={slip.k.nama} id={slip.k.id} ukuran="xl" />
              <div>
                <h3>{slip.k.nama}</h3>
                <p>{slip.k.posisi} · {slip.k.departemen}</p>
                <div className="profil-lencana">
                  <BadgeSlip status={slip.status} />
                  <Badge varian="neutral" ikon="calendar">{PERIODE_LABEL}</Badge>
                </div>
              </div>
            </div>

            {CATATAN_SLIP[slip.k.id] && slip.status !== 'dibayar' && (
              <div className="form-peringatan" role="note">
                <Ikon nama="alert" ukuran={17} />
                <span>{CATATAN_SLIP[slip.k.id]}</span>
              </div>
            )}

            <section className="slip-bagian" aria-label="Rincian pendapatan">
              <h4 className="sub-judul">Pendapatan</h4>
              <dl className="slip-daftar">
                <div><dt>Gaji pokok</dt><dd>{rupiah(slip.r.pokok)}</dd></div>
                <div><dt>Tunjangan jabatan</dt><dd>{rupiah(slip.r.tunjanganJabatan)}</dd></div>
                <div><dt>Tunjangan transport</dt><dd>{rupiah(slip.r.tunjanganTransport)}</dd></div>
                <div className="slip-subtotal"><dt>Bruto</dt><dd>{rupiah(slip.r.bruto)}</dd></div>
              </dl>
            </section>

            <section className="slip-bagian" aria-label="Rincian potongan">
              <h4 className="sub-judul">Potongan</h4>
              <dl className="slip-daftar">
                <div><dt>BPJS Kesehatan</dt><dd>−{rupiah(slip.r.bpjs)}</dd></div>
                <div><dt>PPh 21</dt><dd>−{rupiah(slip.r.pph)}</dd></div>
                {slip.r.potonganLain > 0 && <div><dt>Potongan kasbon</dt><dd>−{rupiah(slip.r.potonganLain)}</dd></div>}
                <div className="slip-subtotal"><dt>Total potongan</dt><dd>−{rupiah(slip.r.totalPotongan)}</dd></div>
              </dl>
            </section>

            <div className="slip-bersih">
              <span>Gaji bersih</span>
              <strong>{rupiah(slip.r.bersih)}</strong>
              <p>Periode {PERIODE_LABEL} · jatuh tempo {RINGKASAN_PAYROLL.deadline}</p>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
