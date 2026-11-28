'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { SacredProduct, SamagriCategory } from '@/types/samagri';

const CATEGORIES: readonly { id: SamagriCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All concepts' }, { id: 'pooja-kit', label: 'Puja kits' },
  { id: 'ganga-jal', label: 'Ganga Jal' }, { id: 'dhoop-incense', label: 'Incense' },
  { id: 'camphor', label: 'Camphor' }, { id: 'mala', label: 'Malas' }, { id: 'altar-vessel', label: 'Vessels' },
];

export default function SamagriPrototypeClient({ products }: { products: readonly SacredProduct[] }) {
  const [category, setCategory] = useState<SamagriCategory | 'all'>('all');
  const filtered = products.filter((product) => category === 'all' || product.category === category);
  return (
    <main className="mx-auto max-w-6xl px-6 py-10 text-[var(--text-cream)]">
      <header className="max-w-2xl space-y-3">
        <p className="text-sm text-[var(--text-dim)]">Shoonaya Kosh · Concept preview</p>
        <h1 className="font-display text-3xl font-semibold">Sacred provisions</h1>
        <p className="text-sm leading-relaxed text-[var(--text-muted-warm)]">
          Explore ideas for a future Samagri collection. Supplier, origin, materials and certification are awaiting review.
          These concepts are not available to buy or reserve.
        </p>
      </header>
      <div className="my-8 flex flex-wrap gap-2" aria-label="Filter concepts">
        {CATEGORIES.map((item) => (
          <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => setCategory(item.id)}
            className="min-h-11 rounded-full border border-[var(--card-border)] px-4 text-sm aria-pressed:bg-[var(--brand-primary-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]">
            {item.label}
          </button>
        ))}
      </div>
      {filtered.length === 0 && <p role="status" className="text-[var(--text-dim)]">No concepts in this category yet.</p>}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => (
          <li key={product.id} className="rounded-3xl border border-[var(--card-border)] bg-[var(--surface-soft)] p-6">
            <Image src={product.image} alt="" width={64} height={64} className="mb-4 object-contain" />
            <h2 className="font-display text-lg font-semibold">{product.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted-warm)]">{product.description}</p>
            <p className="mt-4 text-xs text-[var(--text-dim)]">Supplier review pending · Unavailable</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
