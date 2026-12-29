import { getDharmVeerBySlug } from '@/lib/dharm-veer-db';
import DharmVeerClient from './DharmVeerClient';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

// Public content -- no per-request auth/profile read here. The signed-in
// reader's language preference is applied client-side instead
// (useReaderPreferences, in DharmVeerClient), so this page can be ISR
// cached and served to anonymous readers and crawlers without a Supabase
// round-trip on every view.
export const revalidate = 86400;

export default async function DharmVeerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const rawHero = await getDharmVeerBySlug(createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS }), id);

  if (!rawHero) notFound();

  return (
    <DharmVeerClient
      hero={rawHero}
      appLanguage="en"
      meaningLanguage="en"
      transliterationLanguage="en"
      showTransliteration={true}
      scriptureScript="original"
    />
  );
}
