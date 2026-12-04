/** Product concepts remain unavailable until evidence and supplier review are complete. */
export type SamagriCategory = 'pooja-kit' | 'ganga-jal' | 'dhoop-incense' | 'camphor' | 'mala' | 'altar-vessel';

export interface ProvenanceDetails {
  reviewStatus: 'unverified' | 'verified';
  origin: string | null;
  certifiedPure: boolean;
  purityGuarantee: string | null;
  evidence: readonly { url: string; reviewedBy: string; reviewedAt: string }[];
}

export interface KitItemDetail {
  name: string;
  quantity: string;
  significance: string;
}

export interface SacredProduct {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: SamagriCategory;
  priceInr: number | null;
  priceUsd: number | null;
  image: string;
  description: string;
  publicationStatus: 'preview' | 'published';
  provenance: ProvenanceDetails;
  itemsIncluded?: KitItemDetail[];
  targetObservanceSlugs?: string[];
  inStock: boolean;
  isPreOrder?: boolean;
}

export interface ObservanceSamagriPayload {
  kit: SacredProduct;
  ritualContext: { observanceName: string; targetDate?: string };
  companionEssentials: SacredProduct[];
}
