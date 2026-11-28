import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SACRED_SAMAGRI_CATALOG } from '@/config/samagri-catalog';
import type { SacredProduct } from '@/types/samagri';
import { getSamagriForObservance, getAllSacredProducts, getSamagriPreviewProducts, getSacredProductBySlug, isPublishedSacredProduct } from './resolver';

const fixtures = vi.hoisted(() => ({ products: [] as SacredProduct[] }));
vi.mock('@/config/samagri-catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/samagri-catalog')>();
  fixtures.products.push(...actual.SACRED_SAMAGRI_CATALOG);
  return { ...actual, SACRED_SAMAGRI_CATALOG: fixtures.products };
});
const originals = SACRED_SAMAGRI_CATALOG.map((product) => structuredClone(product));
beforeEach(() => fixtures.products.splice(0, fixtures.products.length, ...structuredClone(originals)));

function reviewedFixture(): SacredProduct {
  return { ...structuredClone(originals.find((product) => product.category === 'pooja-kit')!),
    publicationStatus: 'published', provenance: { reviewStatus: 'verified', origin: 'Test fixture', certifiedPure: false,
      purityGuarantee: null, evidence: [{ url: 'https://example.com/test-record', reviewedBy: 'Test reviewer', reviewedAt: '2026-11-28' }] } };
}

describe('Samagri publication boundary', () => {
  it('keeps every unsourced concept out of recommendations and product lookup', () => {
    expect(getSamagriPreviewProducts().length).toBeGreaterThan(0);
    expect(getAllSacredProducts()).toEqual([]);
    for (const product of originals) {
      expect(product.inStock).toBe(false);
      expect(product.priceInr).toBeNull();
      expect(product.priceUsd).toBeNull();
      expect(product.provenance.certifiedPure).toBe(false);
      expect(product.provenance.origin).toBeNull();
      expect(product.provenance.purityGuarantee).toBeNull();
      expect(product.provenance.evidence).toEqual([]);
      expect(getSacredProductBySlug(product.slug)).toBeNull();
      for (const slug of product.targetObservanceSlugs ?? []) expect(getSamagriForObservance(slug)).toBeNull();
    }
  });

  it('requires publication, review and an identified evidence record independently', () => {
    const product = reviewedFixture();
    expect(isPublishedSacredProduct(product)).toBe(true);
    expect(isPublishedSacredProduct({ ...product, publicationStatus: 'preview' })).toBe(false);
    expect(isPublishedSacredProduct({ ...product, provenance: { ...product.provenance, reviewStatus: 'unverified' } })).toBe(false);
    expect(isPublishedSacredProduct({ ...product, provenance: { ...product.provenance, evidence: [] } })).toBe(false);
    expect(isPublishedSacredProduct({ ...product, provenance: { ...product.provenance, evidence: [{ url: '', reviewedBy: '', reviewedAt: '' }] } })).toBe(false);
  });

  it('does not infer ritual recommendations from partial slug matches or invent delivery dates', () => {
    const product = reviewedFixture();
    product.targetObservanceSlugs = ['test-observance'];
    fixtures.products.push(product);
    expect(getSamagriForObservance('unrelated-test-observance')).toBeNull();
    const result = getSamagriForObservance('test-observance', ' 2028-02-29 ');
    expect(result?.ritualContext).toEqual({ observanceName: product.title, targetDate: '2028-02-29' });
  });

  it.each(['2025-02-31', '2025-02-29', '2100-02-29', '2026-04-31', '2026-13-01', '2026-01-00'])('rejects impossible dates: %s', (date) => {
    const product = reviewedFixture();
    product.targetObservanceSlugs = ['test-observance'];
    fixtures.products.push(product);
    expect(getSamagriForObservance('test-observance', date)).toBeNull();
  });
});
