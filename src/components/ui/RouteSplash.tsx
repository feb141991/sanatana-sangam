'use client';

import { useState } from 'react';
import { SacredLoader } from '@/components/ui/SacredLoader';

/**
 * The splash shown while a private route loads. Only sections that need a sign-in use it as their loading.tsx:
 * above a public page it hides the article from anything that does not run scripts (AGENTS.md, "A Public Page
 * Arrives Whole"). Admin and sign-in pages also need the boundary because they read the address with
 * useSearchParams.
 */
export default function RouteSplash() {
  const [tradition] = useState<string | null>(() => {
    if (typeof document === 'undefined') return null;
    return document.documentElement.getAttribute('data-tradition') || null;
  });

  return <SacredLoader variant="splash" tradition={tradition} />;
}
