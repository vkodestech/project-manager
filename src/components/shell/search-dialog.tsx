'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Ikon, type NamaIkon } from './icons';
import { kelas } from './format';

export interface ItemCari {
  readonly id: string;
  readonly judul: string;
  readonly sub: string;
  readonly href: string;
  readonly grup: 'Halaman' | 'Proyek';
  readonly ikon: NamaIkon;
}

interface Props {
  readonly buka: boolean;
  readonly tutup: () => void;
  readonly items: readonly ItemCari[];
}

/** Dialog pencarian: combobox + listbox, Ctrl+K / '/', panah, Enter, Escape. */
export function SearchDialog({ buka, tutup, items }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [kueri, aturKueri] = useState('');
  const [aktif, aturAktif] = useState(0);
  const idDasar = useId();
  const idHasil = `${idDasar}-hasil`;

  const hasil = useMemo(() => {
    const q = kueri.trim().toLowerCase();
    const cocok = q
      ? items.filter(
          (item) =>
            item.judul.toLowerCase().includes(q) ||
            item.sub.toLowerCase().includes(q) ||
            item.grup.toLowerCase().includes(q),
        )
      : items;
    return cocok.slice(0, 20);
  }, [items, kueri]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) {
      aturKueri('');
      aturAktif(0);
      d.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!buka && d.open) {
      d.close();
    }
  }, [buka]);

  const aktifAman = hasil.length === 0 ? -1 : Math.min(Math.max(aktif, 0), hasil.length - 1);

  function pilih(item: ItemCari | undefined) {
    if (!item) return;
    tutup();
    router.push(item.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (hasil.length > 0) aturAktif((i) => (i + 1) % hasil.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (hasil.length > 0) aturAktif((i) => (i - 1 + hasil.length) % hasil.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pilih(hasil[aktifAman]);
    }
  }

  function onBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) tutup();
  }

  const idAktif = aktifAman >= 0 && hasil[aktifAman] ? `${idDasar}-opsi-${hasil[aktifAman].id}` : undefined;
  const grupUrut: Array<ItemCari['grup']> = ['Halaman', 'Proyek'];

  return (
    <dialog
      ref={ref}
      className="dlg dlg-modal dlg-lg cari-dlg"
      aria-label="Pencarian"
      onCancel={(event) => {
        event.preventDefault();
        tutup();
      }}
      onClick={onBackdrop}
      onClose={() => {
        if (buka) tutup();
      }}
    >
      <div className="dlg-kartu cari-kartu">
        <div className="cari-kepala">
          <Ikon nama="search" ukuran={18} />
          <input
            ref={inputRef}
            type="text"
            className="cari-input"
            role="combobox"
            aria-label="Cari proyek atau halaman"
            aria-expanded="true"
            aria-controls={idHasil}
            aria-autocomplete="list"
            aria-activedescendant={idAktif}
            placeholder="Cari proyek atau halaman…"
            autoComplete="off"
            spellCheck={false}
            value={kueri}
            onChange={(event) => {
              aturKueri(event.target.value);
              aturAktif(0);
            }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="ikon-btn kecil" onClick={tutup} aria-label="Tutup pencarian">
            <Ikon nama="x" ukuran={16} />
          </button>
        </div>

        <div className="cari-isi">
          {hasil.length === 0 ? (
            <p className="cari-kosong" role="status">
              Tidak ada hasil untuk &ldquo;{kueri.trim()}&rdquo;. Coba kata kunci lain.
            </p>
          ) : (
            <ul id={idHasil} role="listbox" aria-label="Hasil pencarian" className="cari-daftar">
              {grupUrut.map((grup) => {
                const anggota = hasil.filter((item) => item.grup === grup);
                if (anggota.length === 0) return null;
                return (
                  <li key={grup} role="presentation">
                    <p className="cari-grup">{grup}</p>
                    <ul role="group" aria-label={grup}>
                      {anggota.map((item) => {
                        const indeks = hasil.findIndex((h) => h.id === item.id);
                        const terpilih = indeks === aktifAman;
                        return (
                          <li
                            key={item.id}
                            id={`${idDasar}-opsi-${item.id}`}
                            role="option"
                            aria-selected={terpilih}
                            className={kelas('cari-opsi', terpilih && 'aktif')}
                            onMouseEnter={() => aturAktif(indeks)}
                            onMouseDown={(event) => {
                              event.preventDefault();
                              pilih(item);
                            }}
                          >
                            <span className="cari-opsi-ikon" aria-hidden="true">
                              <Ikon nama={item.ikon} ukuran={17} />
                            </span>
                            <span className="cari-opsi-teks">
                              <strong>{item.judul}</strong>
                              <span>{item.sub}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="cari-kaki">
          <span>
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd> memilih
          </span>
          <span>
            <kbd className="kbd">Enter</kbd> membuka
          </span>
          <span>
            <kbd className="kbd">Esc</kbd> menutup
          </span>
        </p>
      </div>
    </dialog>
  );
}
