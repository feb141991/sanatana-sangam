import type { Metadata } from 'next';
import { getSamagriPreviewProducts } from '@/lib/samagri/resolver';
import SamagriPrototypeClient from './SamagriPrototypeClient';

export const metadata: Metadata = {
  title: 'Sacred Provisions & Altar Samagri | Shoonaya Kosh',
  description: 'Explore Samagri product concepts. Supplier review is pending; items are unavailable to order.',
  robots: { index: false, follow: true },
};

export default function SamagriPage() {
  const products = getSamagriPreviewProducts();
  return <SamagriPrototypeClient products={products} />;
}
