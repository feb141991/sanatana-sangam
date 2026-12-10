export interface GeoFact {
  label: string;
  value: string;
}

export interface GeoQA {
  question: string;
  answer: string;
}

export interface GeoLink {
  title: string;
  url: string;
}

export interface GeoModel {
  title: string;
  summary: string;
  provenance: string;
  facts: GeoFact[];
  qa: GeoQA[];
  relatedLinks: GeoLink[];
  canonicalUrl?: string;
  reviewedBy?: string;
  /** Who wrote it. A desk or team is an Organization, never a Person (schema.org author). */
  author?: { type: 'Person' | 'Organization'; name: string };
  /** Absolute URL of the page's share image, emitted as Article.image. */
  image?: string;
  datePublished?: string;
  dateModified?: string;
}
