import {
  OFFICIAL_EMAILS,
  OFFICIAL_ENTITY_NAME,
  OFFICIAL_SOCIAL_LINKS,
  OFFICIAL_STORE_LINKS,
  OFFICIAL_WIKIDATA_URL,
} from "@/config/official-links";
import React from 'react';
import type { GeoModel } from '@/lib/seo/geo-model';

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

export function BreadcrumbJsonLd({ items }: { items: { name: string; url: string }[] }) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": items.map((item, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "name": item.name,
      "item": item.url
    }))
  };
  return <JsonLd data={schema} />;
}

export function GeoArticleJsonLd({ geo, url }: { geo: GeoModel; url: string }) {
  const graph: any[] = [];

  // WebPage base
  graph.push({
    "@type": "WebPage",
    "url": url,
    "name": geo.title,
    "description": geo.summary,
  });

  // Article representation
  const articleSchema: any = {
    "@type": "Article",
    "headline": geo.title,
    "description": geo.summary,
    "url": url,
    "mainEntityOfPage": url,
  };

  if (geo.author) {
    articleSchema.author =
      geo.author.type === "Organization"
        ? {
            "@type": "Organization",
            "name": geo.author.name,
            "parentOrganization": { "@id": "https://www.shoonaya.com/#organization" },
          }
        : { "@type": "Person", "name": geo.author.name };
  }

  if (geo.image) {
    articleSchema.image = geo.image;
  }

  if (geo.provenance) {
    articleSchema.isBasedOn = {
      "@type": "CreativeWork",
      "name": geo.provenance
    };
  }

  articleSchema.publisher = {
    "@type": "Organization",
    "name": "Shoonaya",
    "url": "https://www.shoonaya.com",
    "logo": {
      "@type": "ImageObject",
      "url": "https://www.shoonaya.com/icons/icon-512x512.png"
    },
    "sameAs": [
      OFFICIAL_SOCIAL_LINKS.youtube,
      OFFICIAL_SOCIAL_LINKS.pinterest,
      OFFICIAL_SOCIAL_LINKS.linkedin,
      OFFICIAL_SOCIAL_LINKS.instagram,
      OFFICIAL_SOCIAL_LINKS.facebook,
      OFFICIAL_WIKIDATA_URL,
      OFFICIAL_STORE_LINKS.googlePlayCanonical,
    ],
  };

  if (geo.reviewedBy) {
    articleSchema.reviewedBy = {
      "@type": "Person",
      "name": geo.reviewedBy
    };
  }

  if (geo.datePublished) {
    articleSchema.datePublished = geo.datePublished;
  }

  if (geo.dateModified) {
    articleSchema.dateModified = geo.dateModified;
  }

  graph.push(articleSchema);

  // FAQPage representation for Q&A
  if (geo.qa && geo.qa.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "mainEntity": geo.qa.map(item => ({
        "@type": "Question",
        "name": item.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": item.answer
        }
      }))
    });
  }

  const schema = {
    "@context": "https://schema.org",
    "@graph": graph
  };

  return <JsonLd data={schema} />;
}

export interface CityGeoCoverage {
  name: string;
  lat: number;
  lon: number;
  country: string;
  nearbyAreas?: string[];
}

function buildCitySpatialCoverage(city: CityGeoCoverage) {
  return {
    "@type": "Place",
    "name": city.name,
    "address": {
      "@type": "PostalAddress",
      "addressLocality": city.name,
      "addressCountry": city.country,
    },
    "geo": {
      "@type": "GeoCircle",
      "geoMidpoint": {
        "@type": "GeoCoordinates",
        "latitude": city.lat,
        "longitude": city.lon,
      },
      "geoRadius": 60000,
    },
    ...(city.nearbyAreas?.length
      ? {
          "containsPlace": city.nearbyAreas.map((area) => ({
            "@type": "Place",
            "name": area,
          })),
        }
      : {}),
  };
}

export function PanchangPageJsonLd({
  url,
  name,
  description,
  city,
}: {
  url: string;
  name: string;
  description: string;
  city?: CityGeoCoverage;
}) {
  const panchangSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": name,
    "description": description,
    "url": url,
    "publisher": {
      "@type": "Organization",
      "@id": "https://www.shoonaya.com/#organization",
      "name": "Shoonaya",
      "url": "https://www.shoonaya.com",
    },
    "about": { "@type": "Thing", "name": "Hindu Panchang" },
  };

  if (city) {
    panchangSchema.spatialCoverage = buildCitySpatialCoverage(city);
  }

  return <JsonLd data={panchangSchema} />;
}

export function FestivalCityPageJsonLd({
  url,
  name,
  description,
  festivalName,
  city,
}: {
  url: string;
  name: string;
  description: string;
  festivalName: string;
  city: CityGeoCoverage;
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": name,
    "description": description,
    "url": url,
    "publisher": {
      "@type": "Organization",
      "@id": "https://www.shoonaya.com/#organization",
      "name": "Shoonaya",
      "url": "https://www.shoonaya.com",
    },
    "about": { "@type": "Thing", "name": festivalName },
    "spatialCoverage": buildCitySpatialCoverage(city),
  };

  return <JsonLd data={schema} />;
}

export function OrganizationJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://www.shoonaya.com/#organization",
        "name": "Shoonaya",
        "legalName": OFFICIAL_ENTITY_NAME,
        "alternateName": [
          "Shoonaya App",
          "Shoonaya: Find Your Infinite",
          "Sanatan Sangam Shoonaya",
        ],
        "url": "https://www.shoonaya.com",
        "logo": "https://www.shoonaya.com/icons/icon-512x512.png",
        "description": "Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.",
        "disambiguatingDescription": "Shoonaya (shoonaya.com, operated by The RDS Ventures) is a free multi-tradition app for sacred days, Panchang, scripture and daily practice; not a stock brokerage, demat, or financial trading platform.",
        "knowsAbout": [
          "Hindu Panchang",
          "Vrat and Ekadashi",
          "Bhagavad Gita",
          "Sanskrit Stotrams",
          "Japa Meditation",
          "Sanatan Dharma",
          "Sikh Tradition",
          "Buddhist Tradition",
          "Jain Tradition",
        ],
        "email": OFFICIAL_EMAILS.info,
        "sameAs": [
          OFFICIAL_SOCIAL_LINKS.youtube,
          OFFICIAL_SOCIAL_LINKS.pinterest,
          OFFICIAL_SOCIAL_LINKS.linkedin,
          OFFICIAL_SOCIAL_LINKS.instagram,
          OFFICIAL_SOCIAL_LINKS.facebook,
      OFFICIAL_WIKIDATA_URL,
          OFFICIAL_STORE_LINKS.googlePlayCanonical,
        ],
        "contactPoint": [
          {
            "@type": "ContactPoint",
            "contactType": "Customer Support",
            "email": OFFICIAL_EMAILS.support,
            "url": "https://www.shoonaya.com/contact",
          },
          {
            "@type": "ContactPoint",
            "contactType": "Privacy & Data Protection",
            "email": OFFICIAL_EMAILS.privacy,
            "url": "https://www.shoonaya.com/privacy",
          },
          {
            "@type": "ContactPoint",
            "contactType": "Partnerships",
            "email": OFFICIAL_EMAILS.partners,
            "url": "https://www.shoonaya.com/contact",
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://www.shoonaya.com/#website",
        "url": "https://www.shoonaya.com",
        "name": "Shoonaya",
        "description": "Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.",
        "publisher": { "@id": "https://www.shoonaya.com/#organization" },
      },
      {
        "@type": "MobileApplication",
        "@id": "https://www.shoonaya.com/#mobile-app",
        "name": "Shoonaya",
        "operatingSystem": "Android",
        "applicationCategory": "LifestyleApplication",
        "applicationSubCategory": "Spiritual App",
        "description": "Know when tomorrow is sacred. An app with Panchang, festival calendars, Bhakti scripture library, Japa mala, and Pathshala learning.",
        "disambiguatingDescription": "Free app for sacred days, Panchang, scripture and japa by The RDS Ventures; unrelated to stock-trading or demat platforms.",
        "keywords": "Sanatan Dharma app, Hindu Panchang app, Daily Ekadashi Vrat, Bhagavad Gita, Stotram library, 108 Japa Mala, Rahu Kaal, Brahma Muhurta, Sikh Gurpurab, Buddhist Uposatha, Jain calendar",
        "installUrl": "https://www.shoonaya.com/get",
        "downloadUrl": OFFICIAL_STORE_LINKS.googlePlayCanonical,
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD",
        },
        "featureList": [
          "Astronomy-backed Daily Panchang (Tithi, Nakshatra, Yoga, Karana, Rahu Kaal, Brahma Muhurta)",
          "Ekadashi, Purnima, Amavasya, and festival Vrat fasting & Parana rules",
          "Bhakti library with Sanskrit Stotrams, Aartis, and Kathas with IAST transliteration",
          "Pathshala structured learning across Bhagavad Gita, Upanishads, Ramayana, Guru Granth Sahib, Dhammapada, and Jain Agamas",
          "108-bead digital Japa Mala counter and daily Nitya Seva sadhana tracking",
        ],
        "inLanguage": ["en", "hi", "pa"],
        "sameAs": [
          OFFICIAL_STORE_LINKS.googlePlayCanonical,
        ],
        "publisher": { "@id": "https://www.shoonaya.com/#organization" },
      },
      {
        "@type": "Service",
        "@id": "https://www.shoonaya.com/#service-panchang",
        "name": "Astronomy-Backed Dharma Panchang & Festival Engine",
        "provider": { "@id": "https://www.shoonaya.com/#organization" },
        "serviceType": "Astrological & Spiritual Calendar Service",
        "description": "Astronomy-backed tithi, nakshatra, yoga, karana, muhurta, and canonical festival calculations across Hindu, Sikh, Buddhist, and Jain traditions.",
        "areaServed": "Global",
      },
    ],
  };
  return <JsonLd data={schema} />;
}

export function ScriptureCreativeWorkJsonLd({
  title,
  source,
  original,
  transliteration,
  meaning,
  attribution,
  tradition,
  url,
}: {
  title: string;
  source: string;
  original?: string;
  transliteration?: string;
  meaning: string;
  attribution?: string;
  tradition: string;
  url: string;
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "name": title,
    "headline": title,
    "description": meaning.slice(0, 200),
    "inLanguage": ["sa", "pi", "pra", "pa", "hi", "en"],
    "genre": "Sacred Scripture",
    "about": {
      "@type": "Thing",
      "name": tradition.charAt(0).toUpperCase() + tradition.slice(1) + " Dharma",
    },
    ...(attribution ? { "author": { "@type": "Person", "name": attribution } } : {}),
    ...(source ? { "isPartOf": { "@type": "Book", "name": source } } : {}),
    "text": [original, transliteration, meaning].filter(Boolean).join('\n\n'),
    "url": url,
    "publisher": {
      "@type": "Organization",
      "name": "Shoonaya",
      "url": "https://www.shoonaya.com",
      "logo": {
        "@type": "ImageObject",
        "url": "https://www.shoonaya.com/icons/icon-512x512.png"
      },
      "sameAs": [
        OFFICIAL_SOCIAL_LINKS.youtube,
        OFFICIAL_SOCIAL_LINKS.pinterest,
        OFFICIAL_SOCIAL_LINKS.linkedin,
        OFFICIAL_SOCIAL_LINKS.instagram,
        OFFICIAL_SOCIAL_LINKS.facebook,
      OFFICIAL_WIKIDATA_URL,
        "https://apps.apple.com/app/id6793055966",
        OFFICIAL_STORE_LINKS.googlePlayCanonical,
      ],
    }
  };
  return <JsonLd data={schema} />;
}
