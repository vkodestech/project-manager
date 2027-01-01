'use client';

import { useEffect, useState } from 'react';
import { Ikon } from './icons';

interface Notifikasi {
  readonly id: string;
  readonly judul: string;
  readonly isi: string;
}

type Status = 'memuat' | 'siap' | 'galat';

function ambilDaftar(): Promise<Notifikasi[]> {
  return fetch('/api/notifications', {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
    .then((response) => {
      if (!response.ok) throw new Error('gagal');
      return response.json();
    })
    .then((data: unknown) => {
      if (
        data !== null &&
        typeof data === 'object' &&
        'items' in data &&
        Array.isArray((data as { items: unknown }).items)
      ) {
        return (data as { items: Notifikasi[] }).items;
      }
      return [];
    });
}

export function PanelNotif({ onTutup }: { readonly onTutup: () => void }) {
  const [status, aturStatus] = useState<Status>('memuat');
  const [daftar, aturDaftar] = useState<Notifikasi[]>([]);

  useEffect(() => {
    let batal = false;
    ambilDaftar()
      .then((items) => {
        if (batal) return;
        aturDaftar(items);
        aturStatus('siap');
      })
      .catch(() => {
        if (!batal) aturStatus('galat');
      });
    return () => {
      batal = true;
    };
  }, []);

  function cobaMuatUlang() {
    aturStatus('memuat');
    ambilDaftar()
      .then((items) => {
        aturDaftar(items);
        aturStatus('siap');
      })
      .catch(() => aturStatus('galat'));
  }

  return (
    <div className="pop-panel notif-panel" id="panel-notif" role="region" aria-label="Pemberitahuan">
      <div className="notif-kepala">
        <div>
          <p className="eyebrow">Kotak masuk</p>
          <h2>Pemberitahuan</h2>
        </div>
        <button type="button" className="ikon-btn kecil" onClick={onTutup} aria-label="Tutup pemberitahuan">
          <Ikon nama="x" ukuran={16} />
        </button>
      </div>
      <div className="notif-isi">
        {status === 'memuat' ? (
          <div className="notif-kosong" role="status">
            <span className="sr-only">Memuat pemberitahuan...</span>
            <span className="kerangka" aria-hidden="true" />
            <span className="kerangka" aria-hidden="true" />
            <span className="kerangka pendek" aria-hidden="true" />
          </div>
        ) : null}

        {status === 'galat' ? (
          <div className="notif-kosong" role="alert">
            <span className="notif-kosong-ikon" aria-hidden="true">
              <Ikon nama="alert" ukuran={20} />
            </span>
            <strong>Gagal memuat pemberitahuan</strong>
            <p>Periksa koneksi Anda lalu coba lagi.</p>
            <button type="button" className="tombol tombol-kecil" onClick={cobaMuatUlang}>
              Coba lagi
            </button>
          </div>
        ) : null}

        {status === 'siap' && daftar.length === 0 ? (
          <div className="notif-kosong">
            <span className="notif-kosong-ikon" aria-hidden="true">
              <Ikon nama="bell" ukuran={20} />
            </span>
            <strong>Belum ada pemberitahuan</strong>
            <p>Pemberitahuan tentang undangan tim dan pembaruan penting akan muncul di sini.</p>
          </div>
        ) : null}

        {status === 'siap' && daftar.length > 0 ? (
          <ul className="notif-daftar">
            {daftar.map((item) => (
              <li key={item.id} className="notif-item">
                <strong>{item.judul}</strong>
                <p>{item.isi}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
