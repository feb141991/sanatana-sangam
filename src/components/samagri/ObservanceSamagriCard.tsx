import Image from 'next/image';
import { isPublishedSacredProduct } from '@/lib/samagri/resolver';
import type { ObservanceSamagriPayload } from '@/types/samagri';

export function ObservanceSamagriCard({ payload, className = '' }: {
  payload: ObservanceSamagriPayload;
  className?: string;
  onSelectPreorder?: (productId: string) => void;
}) {
  if (!isPublishedSacredProduct(payload.kit)) return null;
  return (
    <section className={`rounded-3xl border border-[var(--card-border)] bg-[var(--surface-soft)] p-6 ${className}`}>
      <Image src={payload.kit.image} alt="" width={64} height={64} />
      <h3 className="mt-3 font-display text-lg text-[var(--text-cream)]">{payload.kit.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted-warm)]">{payload.kit.description}</p>
    </section>
  );
}
