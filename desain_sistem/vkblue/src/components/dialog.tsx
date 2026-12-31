'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Ikon } from './icons';
import { kelas } from '@/lib/format';

type Props = {
  buka: boolean;
  tutup: () => void;
  judul: ReactNode;
  deskripsi?: ReactNode;
  kaki?: ReactNode;
  ukuran?: 'sm' | 'md' | 'lg';
  varian?: 'modal' | 'drawer';
  labelAtas?: string;
  children: ReactNode;
};

export function Dialog({ buka, tutup, judul, deskripsi, children, kaki, ukuran = 'md', varian = 'modal', labelAtas }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idJudul = useId();
  const idDesk = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) {
      d.showModal();
    } else if (!buka && d.open) {
      d.close();
    }
  }, [buka]);

  return (
    <dialog
      ref={ref}
      className={kelas('dlg', `dlg-${varian}`, `dlg-${ukuran}`)}
      aria-labelledby={idJudul}
      aria-describedby={deskripsi ? idDesk : undefined}
      onCancel={(e) => {
        e.preventDefault();
        tutup();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) tutup();
      }}
    >
      <div className="dlg-kartu">
        <div className="dlg-kepala">
          <div className="dlg-judul-bungkus">
            {labelAtas && <p className="eyebrow">{labelAtas}</p>}
            <h2 id={idJudul} className="dlg-judul">{judul}</h2>
            {deskripsi && <p id={idDesk} className="dlg-deskripsi">{deskripsi}</p>}
          </div>
          <button type="button" className="ikon-btn dlg-tutup" onClick={tutup} aria-label="Tutup dialog">
            <Ikon nama="x" ukuran={18} />
          </button>
        </div>
        <div className="dlg-isi">{children}</div>
        {kaki && <div className="dlg-kaki">{kaki}</div>}
      </div>
    </dialog>
  );
}
