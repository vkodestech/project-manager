'use client';

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { Ikon } from './icons';
import { kelas } from './format';

type Props = {
  readonly buka: boolean;
  readonly tutup: () => void;
  readonly judul: ReactNode;
  readonly deskripsi?: ReactNode;
  readonly kaki?: ReactNode;
  readonly ukuran?: 'sm' | 'md' | 'lg';
  readonly labelAtas?: string;
  readonly children: ReactNode;
};

/**
 * Dialog modal berbasis <dialog> native: fokus terperangkap, Escape menutup,
 * dan fokus dikembalikan ke elemen pemicu oleh browser setelah ditutup.
 */
export function Dialog({
  buka,
  tutup,
  judul,
  deskripsi,
  kaki,
  ukuran = 'md',
  labelAtas,
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idJudul = useId();
  const idDesk = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) d.showModal();
    else if (!buka && d.open) d.close();
  }, [buka]);

  function onCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    tutup();
  }

  function onClickBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) tutup();
  }

  return (
    <dialog
      ref={ref}
      className={kelas('dlg', 'dlg-modal', `dlg-${ukuran}`)}
      aria-labelledby={idJudul}
      aria-describedby={deskripsi ? idDesk : undefined}
      onCancel={onCancel}
      onClick={onClickBackdrop}
      onClose={() => {
        if (buka) tutup();
      }}
    >
      <div className="dlg-kartu">
        <header className="dlg-kepala">
          <div className="dlg-judul-bungkus">
            {labelAtas ? <p className="eyebrow">{labelAtas}</p> : null}
            <h2 id={idJudul} className="dlg-judul">
              {judul}
            </h2>
            {deskripsi ? (
              <p id={idDesk} className="dlg-desk">
                {deskripsi}
              </p>
            ) : null}
          </div>
          <button type="button" className="ikon-btn dlg-tutup" onClick={tutup} aria-label="Tutup dialog">
            <Ikon nama="x" ukuran={18} />
          </button>
        </header>
        <div className="dlg-isi">{children}</div>
        {kaki ? <footer className="dlg-kaki">{kaki}</footer> : null}
      </div>
    </dialog>
  );
}
