/**
 * tradition-profile-lookup.ts
 *
 * Which `tradition_profiles` row decides a person's festival-date method
 * (Ekadashi, Janmashtami) from the sampradaya saved on their profile.
 *
 * The app saves the keys of `tradition_subcategories` ('iskcon', 'vaishnava',
 * 'arya_samaj', ...). `tradition_profiles` has its own slugs and fewer rows.
 * Before 2026-12-08 the lookup used the saved key as the slug, so six of the ten
 * Hindu choices (ISKCON, Vaishnava, Arya Samaj, Veerashaiva, Advaita Vedanta,
 * Other) matched no row. With no method, Janmashtami and Yogini Ekadashi were
 * held for review and showed no date, which is worse than choosing nothing.
 *
 * Now:
 * - a saved key whose row has another name is translated (`iskcon` ->
 *   `gaudiya_iskcon`);
 * - for a Hindu profile, a choice with no row of its own falls back to
 *   `unspecified` (the Smarta method, labelled unspecified; launch governance
 *   2026-08-10 point 2), as a Hindu profile with no sampradaya already did.
 *
 * Callers fetch every candidate slug in ONE query and pick the first present.
 * A failed or timed-out read must stay a failure (no row, method unknown, the
 * dates held for review), never become the `unspecified` fallback: that would
 * show Smarta dates to someone who chose a Vaishnava tradition.
 */

/** Saved sampradaya key -> `tradition_profiles.slug`, only where the two differ. */
const SAMPRADAYA_TO_TRADITION_PROFILE: Readonly<Record<string, string>> = {
  iskcon: 'gaudiya_iskcon',
};

export const UNSPECIFIED_TRADITION_PROFILE = 'unspecified';

/**
 * The `tradition_profiles` slugs to look up, in order of preference.
 * `fallbackToUnspecified` is the caller's existing condition for using the
 * unspecified row (an authenticated Hindu profile).
 */
export function traditionProfileLookupSlugs(
  sampradaya: string | null | undefined,
  fallbackToUnspecified: boolean,
): string[] {
  const clean = sampradaya?.trim().toLowerCase() || null;
  const slugs: string[] = [];
  if (clean) slugs.push(SAMPRADAYA_TO_TRADITION_PROFILE[clean] ?? clean);
  if (fallbackToUnspecified && !slugs.includes(UNSPECIFIED_TRADITION_PROFILE)) {
    slugs.push(UNSPECIFIED_TRADITION_PROFILE);
  }
  return slugs;
}

/** The first row, in the order of `slugs`, that the query returned. */
export function pickTraditionProfileRow<T extends { slug: string }>(
  rows: readonly T[] | null | undefined,
  slugs: readonly string[],
): T | null {
  if (!rows || rows.length === 0) return null;
  for (const slug of slugs) {
    const row = rows.find((candidate) => candidate.slug === slug);
    if (row) return row;
  }
  return null;
}

export type TraditionProfileMethodRow = { slug: string; ekadashi_method: string | null };

export interface SampradayaDateMethod {
  /** The method whose dates this choice sees where traditions differ (Janmashtami, Ekadashi variants). */
  date_method: 'smarta' | 'vaishnava' | null;
  /** True when the choice has no method of its own and uses the unspecified (Smarta) fallback. */
  date_method_is_fallback: boolean;
}

/**
 * The method a sampradaya choice gets, for /api/traditions to send next to the
 * choice, so the app can say it without keeping its own copy of the mapping.
 * Null when the method table could not be read (`methodRows` null) or for a
 * non-Hindu tradition: the app then shows nothing rather than a guess.
 */
export function sampradayaDateMethod(
  traditionKey: string,
  sampradayaKey: string,
  methodRows: readonly TraditionProfileMethodRow[] | null,
): SampradayaDateMethod {
  if (traditionKey !== 'hindu' || !methodRows) return { date_method: null, date_method_is_fallback: false };
  const slugs = traditionProfileLookupSlugs(sampradayaKey, true);
  const row = pickTraditionProfileRow(methodRows, slugs);
  const method = row?.ekadashi_method === 'vaishnava_suddha'
    ? 'vaishnava'
    : row?.ekadashi_method === 'smarta'
      ? 'smarta'
      : null;
  return {
    date_method: method,
    date_method_is_fallback: method !== null && row?.slug === UNSPECIFIED_TRADITION_PROFILE,
  };
}
