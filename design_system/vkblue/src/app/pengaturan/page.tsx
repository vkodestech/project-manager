import type { Metadata } from 'next';
import { HalamanPengaturan } from './konten';

export const metadata: Metadata = { title: 'Pengaturan' };

export default function Page() {
  return <HalamanPengaturan />;
}
