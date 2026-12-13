import type { Metadata } from 'next';

/**
 * Standard robots directive for indexable public pages that override a parent
 * layout's `robots` (e.g. `pathshala/layout.tsx`) without dropping Google's
 * `max-image-preview:large` setting.
 */
export const INDEXABLE_ROBOTS: NonNullable<Metadata['robots']> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
  },
};
