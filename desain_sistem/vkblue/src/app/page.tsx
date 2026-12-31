import type { Metadata } from 'next';
import { Ringkasan } from './ringkasan';

export const metadata: Metadata = { title: 'Ringkasan' };

export default function Page() {
  return <Ringkasan />;
}
