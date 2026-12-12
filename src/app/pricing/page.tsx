import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Shoonaya',
  robots: { index: false, follow: true },
};

/** Retired free-launch URL; forward stale links to the home page. */
export default function PricingPage(): never {
  redirect('/');
}
