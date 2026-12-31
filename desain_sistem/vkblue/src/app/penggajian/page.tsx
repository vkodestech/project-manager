import type { Metadata } from 'next';
import { HalamanPenggajian } from './konten';

export const metadata: Metadata = { title: 'Penggajian' };

export default function Page() {
  return <HalamanPenggajian />;
}
