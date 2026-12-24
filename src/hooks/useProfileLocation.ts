'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase';

export interface ProfileSavedLocation {
  lat: number | null;
  lon: number | null;
  city: string;
  timezone: string | undefined;
  tradition: string;
}

/**
 * Reads the signed-in reader's saved location/tradition client-side, after
 * hydration. Kundali and Panchang-today previously read this server-side via
 * auth.getUser() + a profiles query purely to default the location away from
 * the Ujjain reference point, which forced those public SEO pages into fully
 * dynamic rendering for every visitor. Feed the result into the same
 * resolveObservanceLocation() the server page used, so the resolution rules
 * (device > saved > reference) stay in exactly one place.
 *
 * Returns null until a signed-in user's profile has loaded; callers keep
 * showing the reference-location default until then.
 */
export function useProfileLocation(): ProfileSavedLocation | null {
  const [location, setLocation] = useState<ProfileSavedLocation | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user || cancelled) return;
      const { data: profile } = await supabase
        .from('profiles')
        .select('latitude, longitude, city, neighbourhood, tradition, timezone')
        .eq('id', user.id)
        .maybeSingle();
      if (!profile || cancelled) return;
      setLocation({
        lat: profile.latitude ?? null,
        lon: profile.longitude ?? null,
        city: profile.neighbourhood ?? profile.city ?? '',
        timezone: profile.timezone ?? undefined,
        tradition: profile.tradition ?? 'other',
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return location;
}
