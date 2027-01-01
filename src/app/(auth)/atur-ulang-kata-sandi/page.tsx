import type { Metadata } from 'next';
import { ResetForm } from './reset-form';

export const metadata: Metadata = {
  title: 'Atur ulang kata sandi',
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return <ResetForm />;
}
