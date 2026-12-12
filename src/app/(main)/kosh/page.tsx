import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import KoshClient from './KoshClient';

export const metadata: Metadata = {
  title: 'Kosh | Shoonaya',
  robots: { index: false, follow: true },
};

export default async function KoshPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: profile }, { data: latestSadhana }, { data: maxSadhana }] = await Promise.all([
    supabase
      .from('profiles')
      .select('seva_score, shloka_streak, tradition, active_symbol_id')
      .eq('id', user.id)
      .single(),
    supabase
      .from('daily_sadhana')
      .select('streak_count')
      .eq('user_id', user.id)
      .not('streak_count', 'is', null)   // same as home page — skip rows where streak not yet recorded today
      .order('date', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('daily_sadhana')
      .select('streak_count')
      .eq('user_id', user.id)
      .order('streak_count', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const streak = latestSadhana?.streak_count ?? profile?.shloka_streak ?? 0;
  const longestStreak = maxSadhana?.streak_count ?? 0;

  return (
    <KoshClient
      userId={user.id}
      streak={streak}
      sevaScore={profile?.seva_score ?? 0}
      tradition={profile?.tradition ?? 'hindu'}
      activeSymbolId={(profile as { active_symbol_id?: string | null } | null)?.active_symbol_id ?? null}
      longestStreak={longestStreak}
    />
  );
}
