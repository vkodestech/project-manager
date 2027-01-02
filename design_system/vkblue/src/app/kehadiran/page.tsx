import type { Metadata } from 'next';
import { HalamanKehadiran } from './konten';

export const metadata: Metadata = { title: 'Kehadiran' };

export default function Page() {
  return <HalamanKehadiran />;
}
