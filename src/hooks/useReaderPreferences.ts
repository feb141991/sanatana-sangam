'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase';

export interface ReaderPreferencesData {
  appLanguage: string;
  meaningLanguage: string;
  transliterationLanguage: string;
  showTransliteration: boolean;
  scriptureScript: string;
  tradition: string | null;
}

export interface ReaderPreferencesState {
  /** null until a signed-in user's profile has loaded. */
  preferences: ReaderPreferencesData | null;
  /** True as soon as we know there is a signed-in user, even before their profile loads. */
  isSignedIn: boolean;
}

const READER_PREFERENCE_COLUMNS =
  'app_language, meaning_language, transliteration_language, show_transliteration, scripture_script, tradition';

/**
 * Reads the signed-in reader's display/content preferences client-side, after
 * hydration. This exists so public reader pages (katha, vrat, dharm veer) can
 * render statically/ISR-cached for every visitor -- including anonymous
 * readers and crawlers, who are most of their traffic -- instead of forcing a
 * dynamic, auth-checking render on every single view just to personalize
 * display language for the signed-in minority.
 *
 * `preferences` stays null until a signed-in user's profile has loaded;
 * callers keep using their own server-passed default until then -- the same
 * values that previously came from the server-side profile read, just
 * applied a beat after first paint. `isSignedIn` resolves slightly earlier
 * (as soon as auth state is known) for callers that only need to gate a
 * client-side fetch, not personalize display text.
 */
export function useReaderPreferences(): ReaderPreferencesState {
  const [state, setState] = useState<ReaderPreferencesState>({
    preferences: null,
    isSignedIn: false,
  });

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (cancelled) return;
      if (!user) {
        setState({ preferences: null, isSignedIn: false });
        return;
      }
      setState((prev) => ({ ...prev, isSignedIn: true }));

      const { data } = await supabase
        .from('profiles')
        .select(READER_PREFERENCE_COLUMNS)
        .eq('id', user.id)
        .maybeSingle();
      if (!data || cancelled) return;
      setState({
        isSignedIn: true,
        preferences: {
          appLanguage: data.app_language ?? 'en',
          meaningLanguage: data.meaning_language ?? 'en',
          transliterationLanguage: data.transliteration_language ?? 'en',
          showTransliteration: data.show_transliteration ?? true,
          scriptureScript: data.scripture_script ?? 'original',
          tradition: data.tradition ?? null,
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
