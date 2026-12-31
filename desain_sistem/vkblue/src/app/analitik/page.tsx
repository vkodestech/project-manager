import type { Metadata } from 'next';
import { HalamanAnalitik } from './konten';

export const metadata: Metadata = { title: 'Analitik' };

export default function Page() {
  return <HalamanAnalitik />;
}
