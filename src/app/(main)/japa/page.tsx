import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Japa | Shoonaya',
  robots: { index: false, follow: true },
};

export default function JapaRedirectPage() {
  redirect('/bhakti/mala');
}
