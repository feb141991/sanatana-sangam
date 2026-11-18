import { redirect } from 'next/navigation';
import { getAuthUser, getSupabaseClient } from '@/lib/auth-cache';
import { createAdminClient } from '@/lib/supabase-admin';
import BottomNav from '@/components/layout/BottomNav';
import AIChatFABWrapper from '@/components/layout/AIChatFABWrapper';
import { TraditionSync } from '@/components/providers/TraditionSync';
import { LocationProvider } from '@/lib/LocationContext';
import { EngineProvider } from '@/contexts/EngineContext';
import { LanguageProvider } from '@/lib/i18n/LanguageContext';
import type { AppLang } from '@/lib/i18n/translations';
import type { User } from '@supabase/supabase-js';
import { profileAvatarUrl } from '@/lib/auth-profile';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

function profileName(user: User) {
  const meta = user.user_metadata ?? {};
  const name = typeof meta.full_name === 'string' ? meta.full_name
    : typeof meta.name === 'string' ? meta.name
    : user.email?.split('@')[0];
  return name?.trim() || 'Shoonaya Seeker';
}

function profileUsername(user: User) {
  const meta = user.user_metadata ?? {};
  const raw = typeof meta.username === 'string' && meta.username.trim()
    ? meta.username
    : typeof meta.full_name === 'string' && meta.full_name.trim()
    ? meta.full_name
    : typeof meta.name === 'string' && meta.name.trim()
    ? meta.name
    : user.email?.split('@')[0];
  const base = raw
    ?.toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24);
  return `${base || 'seeker'}_${user.id.slice(0, 8)}`;
}

const LAYOUT_PROFILE_COLUMNS =
  'latitude, longitude, city, country, country_code, tradition, full_name, username, app_language, is_banned';

/**
 * Thrown when the profile cannot be read or created. A failed read is not a missing row: signing the person out, or
 * writing a fresh profile over theirs, because the database was slow would be wrong. Next shows the "Try again" page.
 */
// Not exported: Next.js only allows its own named exports from a layout file.
class ProfileUnavailableError extends Error {
  constructor() {
    super('profile_unavailable');
    this.name = 'ProfileUnavailableError';
  }
}

/**
 * Creates the profile row only if it is still missing. It must never write over a row that exists: the read that said
 * "missing" can be wrong (a failed read, or the row appearing a moment later), and the row holds tradition, language,
 * location and onboarding progress.
 */
async function repairMissingProfile(user: User) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  const admin = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS }) as any;
  const insertProfile = {
    id: user.id,
    full_name: profileName(user),
    username: profileUsername(user),
    avatar_url: profileAvatarUrl(user),
    app_language: 'en',
    tradition: null,
    onboarding_completed: false,
  };

  const { data: inserted, error } = await admin
    .from('profiles')
    .upsert(insertProfile, { onConflict: 'id', ignoreDuplicates: true })
    .select('id');

  if (error) {
    console.error('[main-layout] profile repair failed:', {
      userId: user.id.slice(0, 8),
      code: error.code,
    });
    throw new ProfileUnavailableError();
  }

  if (!inserted || inserted.length === 0) {
    // The row exists after all. Use it as it is.
    const { data: existing, error: readError } = await admin
      .from('profiles')
      .select(LAYOUT_PROFILE_COLUMNS)
      .eq('id', user.id)
      .maybeSingle();
    if (readError || !existing) {
      console.error('[main-layout] profile re-read failed:', { userId: user.id.slice(0, 8), code: readError?.code });
      throw new ProfileUnavailableError();
    }
    return existing;
  }

  return {
    latitude: null,
    longitude: null,
    city: null,
    country: null,
    country_code: null,
    tradition: null,
    full_name: insertProfile.full_name,
    username: insertProfile.username,
    app_language: insertProfile.app_language,
    is_banned: false,
  };
}

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthUser();
  const userId = user?.id ?? '';
  // Reuse the same cached client — prevents token-refresh divergence
  const supabase = await getSupabaseClient();

  let savedLat:         number | null = null;
  let savedLon:         number | null = null;
  let savedCity:        string        = '';
  let savedCountry:     string        = '';
  let savedCountryCode: string        = '';
  let userName:         string        = 'Sadhak';
  let tradition:        string        = 'hindu';
  let appLanguage: AppLang            = 'en';

  if (user) {
    const { data, error: profileError } = await supabase
      .from('profiles')
      .select(LAYOUT_PROFILE_COLUMNS)
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      // A failed read says nothing about the row. Do not repair, sign out, or show defaults as if they were the
      // person's tradition and language: fail closed (this also means a suspended account is never let through
      // because the suspension could not be read).
      console.error('[main-layout] profile read failed:', { userId: user.id.slice(0, 8), code: profileError.code });
      throw new ProfileUnavailableError();
    }

    let profile = data;
    if (!profile) {
      profile = await repairMissingProfile(user);
      if (!profile) {
        redirect('/auth/sign-out?reason=missing_profile');
      }
    }

    // Enforce suspension
    if (profile.is_banned) {
      redirect('/banned');
    }

    // NOTE: onboarding redirect intentionally removed from layout.
    // The layout wraps /onboarding itself — redirecting here caused an
    // infinite loop (layout → redirect /onboarding → layout → repeat).
    // Onboarding gate lives in home/page.tsx only.

    savedLat         = profile.latitude     ?? null;
    savedLon         = profile.longitude    ?? null;
    savedCity        = profile.city         ?? '';
    savedCountry     = profile.country      ?? '';
    savedCountryCode = profile.country_code ?? '';
    userName         = profile.full_name ?? profile.username ?? 'Sadhak';
    tradition        = profile.tradition ?? 'hindu';

    const rawLang = profile.app_language ?? 'en';
    appLanguage = (['en', 'hi', 'pa'] as AppLang[]).includes(rawLang as AppLang)
      ? (rawLang as AppLang)
      : 'en';
  }

  return (
    <LanguageProvider lang={appLanguage}>
      <div className="min-h-screen flex min-w-0 flex-col overflow-x-hidden">
        <main className="flex-1 min-w-0 max-w-2xl mx-auto w-full overflow-x-hidden px-3 pt-safe-top pb-28 sm:px-4">
          <EngineProvider userId={userId || null} tradition={tradition}>
            <LocationProvider
              userId={userId || null}
              savedLat={savedLat}
              savedLon={savedLon}
              savedCity={savedCity}
              savedCountry={savedCountry}
              savedCountryCode={savedCountryCode}
            >
              {children}
            </LocationProvider>
          </EngineProvider>
        </main>
        <BottomNav isGuest={!user} />
        <AIChatFABWrapper userId={userId} tradition={tradition} userName={userName} isGuest={!user} appLanguage={appLanguage} />
        {/* Persist tradition to localStorage for cold-start loader */}
        {user && <TraditionSync tradition={tradition} />}
      </div>
    </LanguageProvider>
  );
}
