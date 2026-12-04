import { SACRED_SAMAGRI_CATALOG } from '@/config/samagri-catalog';
import { parseIsoDate } from '@/lib/iso-date';
import type { ObservanceSamagriPayload, SacredProduct } from '@/types/samagri';

/** A preview must never become an observance recommendation or an orderable item. */
export function isPublishedSacredProduct(product: SacredProduct): boolean {
  return product.publicationStatus === 'published'
    && product.provenance.reviewStatus === 'verified'
    && product.provenance.evidence.length > 0
    && product.provenance.evidence.every((entry) =>
      /^https:\/\//.test(entry.url) && entry.reviewedBy.trim().length > 0 && entry.reviewedAt.trim().length > 0);
}

function normalizeSlug(slug: string): string {
  return slug.trim().toLowerCase().replace(/^katha-/, '').replace(/^vrat-/, '');
}

export function getSamagriForObservance(observanceSlug: string, targetDateStr?: string): ObservanceSamagriPayload | null {
  const date = targetDateStr === undefined ? null : parseIsoDate(targetDateStr, { allowFuture: true });
  if (date && !date.ok) return null;
  const normalized = normalizeSlug(observanceSlug);
  const products = getAllSacredProducts();
  const kit = products.find((product) => product.category === 'pooja-kit'
    && product.targetObservanceSlugs?.some((target) => normalizeSlug(target) === normalized));
  if (!kit) return null;
  return {
    kit,
    ritualContext: { observanceName: kit.title, ...(date?.ok ? { targetDate: date.iso } : {}) },
    companionEssentials: products.filter((product) => product.id !== kit.id && product.category !== 'pooja-kit').slice(0, 2),
  };
}

/** Product surfaces and recommendations use only reviewed, published records. */
export function getAllSacredProducts(): readonly SacredProduct[] {
  return SACRED_SAMAGRI_CATALOG.filter(isPublishedSacredProduct);
}

/** Explicitly labelled, non-orderable concept surface only. */
export function getSamagriPreviewProducts(): readonly SacredProduct[] {
  return SACRED_SAMAGRI_CATALOG.filter((product) => product.publicationStatus === 'preview');
}

export function getSacredProductBySlug(slug: string): SacredProduct | null {
  return getAllSacredProducts().find((product) => product.slug === slug) ?? null;
}
