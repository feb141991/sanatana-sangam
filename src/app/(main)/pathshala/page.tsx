import type { Metadata } from 'next';
import Link from 'next/link';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { getAuthUser } from '@/lib/auth-cache';
import { SEED_PATHS, type PathshalaPath } from '@/lib/pathshala-paths';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { INDEXABLE_ROBOTS } from '@/lib/seo/robots-meta';
import PathshalaClient from './PathshalaClient';

const PATHSHALA_TITLE = 'Pathshala: Guided Scripture Courses | Shoonaya';
const PATHSHALA_DESCRIPTION =
  'Explore 45 structured scripture courses across Hindu, Sikh, Buddhist, and Jain traditions — Bhagavad Gita, Upanishads, Ramayana, Guru Granth Sahib, Dhammapada, and Jain Agamas.';

export const metadata: Metadata = {
  title: PATHSHALA_TITLE,
  description: PATHSHALA_DESCRIPTION,
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    title: PATHSHALA_TITLE,
    description: PATHSHALA_DESCRIPTION,
    url: 'https://www.shoonaya.com/pathshala',
    type: 'website',
  },
  alternates: {
    canonical: 'https://www.shoonaya.com/pathshala',
  },
};

const TRADITION_GROUPS: Array<{ key: PathshalaPath['tradition']; label: string }> = [
  { key: 'hindu', label: 'Sanatan (Hindu) Tradition' },
  { key: 'sikh', label: 'Sikh Tradition' },
  { key: 'buddhist', label: 'Buddhist Tradition' },
  { key: 'jain', label: 'Jain Tradition' },
];

function PublicPathshalaDirectory() {
  return (
    <div className="min-h-screen bg-[#0d0905] text-[#f7f2ea] px-4 py-8 max-w-5xl mx-auto">
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', url: 'https://www.shoonaya.com' },
          { name: 'Pathshala', url: 'https://www.shoonaya.com/pathshala' },
        ]}
      />

      <header className="mb-8 border-b border-[#c5a059]/20 pb-6">
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#c5a059]">
          Pathshala: Guided Scripture Courses
        </h1>
        <p className="text-sm sm:text-base text-[#f7f2ea]/80 mt-2 max-w-3xl">
          Shoonaya Pathshala offers {SEED_PATHS.length} structured scripture courses across Hindu,
          Sikh, Buddhist, and Jain traditions with primary texts, transliterations, and lesson
          notes. Browse every course below, or sign in to track your reading progress and saved
          verses.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/login?next=/pathshala"
            className="inline-flex min-h-11 items-center rounded-lg bg-[#c5a059] px-4 py-2 text-sm font-medium text-[#0d0905] hover:opacity-90"
          >
            Sign in to track progress &amp; saved verses
          </Link>
        </div>
      </header>

      <div className="space-y-10">
        {TRADITION_GROUPS.map(({ key, label }) => {
          const courses = SEED_PATHS.filter((p) => p.tradition === key);
          if (courses.length === 0) return null;
          return (
            <section key={key} aria-labelledby={`tradition-${key}`}>
              <h2
                id={`tradition-${key}`}
                className="text-xl font-serif font-semibold text-[#c5a059] mb-4"
              >
                {label} ({courses.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {courses.map((course) => (
                  <Link
                    key={course.id}
                    href={`/pathshala/${course.id}`}
                    className="block rounded-xl border border-[#c5a059]/25 bg-[#16100a] p-4 hover:border-[#c5a059]/60 transition-colors"
                  >
                    <h3 className="font-serif text-base font-semibold text-[#f7f2ea]">
                      {course.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#f7f2ea]/75 line-clamp-3">
                      {course.description}
                    </p>
                    <p className="mt-3 text-xs text-[#c5a059] capitalize">
                      {course.difficulty} · {course.total_lessons} lessons
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default async function PathshalaPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; entryId?: string; sectionId?: string }>;
}) {
  const user = await getAuthUser();
  if (!user) {
    return <PublicPathshalaDirectory />;
  }

  const supabase = await createServerSupabaseClient();

  const [{ data: profile }, { data: shrutiStats }] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name, username, tradition, app_language, meaning_language, transliteration_language, show_transliteration')
      .eq('id', user.id)
      .single(),

    supabase
      .from('pathshala_recitation_stats')
      .select('user_id, avg_overall_score, scored_count, unique_verses_attempted, certified_count, total_recordings')
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  let communityRank: number | undefined = undefined;
  if (shrutiStats && shrutiStats.scored_count >= 3) {
    const { count: betterCount } = await supabase
      .from('pathshala_recitation_stats')
      .select('id', { count: 'exact', head: true })
      .gt('avg_overall_score', shrutiStats.avg_overall_score ?? 0)
      .gte('scored_count', 3);
    
    communityRank = (betterCount ?? 0) + 1;
  }

  const params = await searchParams;
  const validTabs = ['learn', 'scripture', 'explore'] as const;
  type Tab = typeof validTabs[number];
  let initialTab: Tab = validTabs.includes(params.tab as Tab)
    ? (params.tab as Tab)
    : 'learn';

  // Force scripture tab if deep-linking to an entry or section
  if (params.entryId || params.sectionId) {
    initialTab = 'scripture';
  }

  return (
    <PathshalaClient
      userId={user.id}
      userName={profile?.full_name ?? profile?.username ?? 'Sadhak'}
      tradition={profile?.tradition ?? 'hindu'}
      initialTab={initialTab}
      initialEntryId={params.entryId}
      initialSectionId={params.sectionId}
      appLanguage={(profile as any)?.app_language ?? 'en'}
      meaningLanguage={(profile as any)?.meaning_language ?? 'en'}
      transliterationLanguage={(profile as any)?.transliteration_language ?? 'en'}
      showTransliteration={(profile as any)?.show_transliteration ?? true}
      shrutiStats={shrutiStats}
      communityRank={communityRank}
    />
  );
}
