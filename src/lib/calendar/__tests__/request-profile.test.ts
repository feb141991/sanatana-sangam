/**
 * Request-profile resolution: cookie OR Bearer, and an unconditional lookup.
 *
 * The calendar routes previously called `createServerSupabaseClient().auth
 * .getUser()`, which reads COOKIES ONLY. The native app authenticates with a
 * Bearer token via `apiFetch`, so that call returned no user, the profile row was
 * never read, and every native user silently received `legacy-ujjain` and
 * `tradition: 'all'` regardless of what they had chosen. Nothing failed loudly --
 * the code simply fell through to its defaults, which is why it survived.
 *
 * `getApiUser` already handled cookie-then-Bearer and was not being used here, so
 * these tests pin the wiring rather than the token parsing itself.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const getApiUser = vi.fn();
vi.mock('@/lib/api-auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/api-auth')>(),
  getApiUser: (...a: unknown[]) => getApiUser(...a),
}));
vi.mock('@/lib/supabase-server', () => ({
  createServerSupabaseClient: async () => makeClient(null),
}));

function makeClientWithError(error: { code: string; message: string }) {
  return makeClient(null, error);
}

const calendarDefinitions: Record<string, Record<string, unknown>> = {
  'legacy-ujjain': { slug: 'legacy-ujjain', month_system: null, era: 'vikram_north' },
  gujarati_amanta: { slug: 'gujarati_amanta', month_system: 'amanta', era: 'vikram_gujarat' },
  tamil_solar: { slug: 'tamil_solar', month_system: 'solar', era: 'shaka' },
};

const traditionDefinitions: Record<string, Record<string, unknown>> = {
  gaudiya_iskcon: {
    slug: 'gaudiya_iskcon',
    ekadashi_method: 'vaishnava_suddha',
    janmashtami_method: 'vaishnava_rohini',
  },
  unspecified: {
    slug: 'unspecified',
    ekadashi_method: 'smarta',
    janmashtami_method: 'smarta_nishita',
  },
  shaiva: {
    slug: 'shaiva',
    ekadashi_method: 'smarta',
    janmashtami_method: 'smarta_nishita',
  },
  vaishnava: {
    slug: 'vaishnava',
    ekadashi_method: 'vaishnava_suddha',
    janmashtami_method: 'vaishnava_rohini',
  },
};

/** Minimal table-aware Supabase stand-in for the three reads in the resolver. */
function makeClient(
  profile: Record<string, unknown> | null,
  profileError: { code: string; message: string } | null = null,
  traditionError: { code: string; message: string } | null = null,
) {
  return {
    from: (table: string) => ({
      select: () => ({
        // tradition_profiles is read for every candidate slug in one query.
        in: async (_column: string, values: string[]) => ({
          data: traditionError || table !== 'tradition_profiles'
            ? null
            : values.map(v => traditionDefinitions[v]).filter(Boolean),
          error: traditionError,
        }),
        eq: (_column: string, value: string) => ({
          single: async () => ({ data: table === 'profiles' ? profile : null, error: profileError }),
          maybeSingle: async () => ({
            data: table === 'calendar_profiles'
              ? calendarDefinitions[value] ?? null
              : table === 'tradition_profiles'
                ? traditionDefinitions[value] ?? null
                : null,
            error: null,
          }),
        }),
      }),
    }),
  } as any;
}

const {
  resolveRequestProfile,
  resolveSpiritualDateTimezone,
  DEFAULT_CALENDAR_PROFILE,
  shiftDate,
} = await import('../request-profile');

/** Fake request: no credentials unless given. */
const req = (opts: { bearer?: boolean; cookie?: boolean } = {}) => ({
  headers: new Headers(opts.bearer ? { authorization: 'Bearer tok' } : {}),
  cookies: { getAll: () => (opts.cookie ? [{ name: 'sb-access-token', value: 'x' }] : []) },
}) as any;

beforeEach(() => getApiUser.mockReset());

describe('resolveRequestProfile — authentication', () => {
  it('reads the profile for a Bearer-authenticated (native) caller', () => {
    // The regression that mattered: this returned the default for every native
    // user because the lookup was cookie-only.
    getApiUser.mockResolvedValue({
      user: { id: 'u1' },
      error: null,
      supabase: makeClient({ calendar_profile: 'gujarati_amanta', tradition: 'hindu', sampradaya: 'gaudiya_iskcon' }),
    });

    return resolveRequestProfile(req(), { tradition: 'all', calendarProfile: '' }).then(r => {
      expect(r.calendarProfile).toBe('gujarati_amanta');
      expect(r.tradition).toBe('hindu');
      expect(r.sampradaya).toBe('gaudiya_iskcon');
      expect(r.isAuthenticated).toBe(true);
    });
  });

  it('falls back to the default profile for an anonymous caller', async () => {
    getApiUser.mockResolvedValue({ user: null, error: new Error('Unauthorized'), supabase: null });
    const r = await resolveRequestProfile(req(), { tradition: 'all', calendarProfile: '' });
    expect(r.calendarProfile).toBe(DEFAULT_CALENDAR_PROFILE);
    expect(r.sampradaya).toBeNull();
    expect(r.isAuthenticated).toBe(false);
  });

  it('an authenticated Hindu user with no stated sampradaya resolves to Smarta, not unknown', async () => {
    // The regression this pins: a caller that skips the 'unspecified' fallback
    // (or forgets to fetch+pass the tradition_profiles definition at all, as
    // src/app/api/native/home-summary/route.ts did before this fix) leaves
    // ekadashiMethod/janmashtamiMethod at 'unknown'. selectTraditionVariant()
    // has no branch for 'unknown' (by design -- see ekadashi-selection.ts's
    // header comment), so every variant of a disputed festival (Janmashtami,
    // named Ekadashis) is left `under_review` with civilDate: null instead of
    // showing the Smarta default this governance rule promises.
    getApiUser.mockResolvedValue({
      user: { id: 'u1' },
      error: null,
      supabase: makeClient({ calendar_profile: 'gujarati_amanta', tradition: 'hindu', sampradaya: null }),
    });

    const r = await resolveRequestProfile(req(), { tradition: 'all', calendarProfile: '' });

    expect(r.sampradaya).toBeNull();
    expect(r.context.displayedTraditionProfile).toBe('unspecified');
    expect(r.ekadashiMethod).toBe('smarta');
    expect(r.context.janmashtamiMethod).toBe('smarta_nishita');
    expect(r.ekadashiMethod).not.toBe('unknown');
  });
});

describe('resolveRequestProfile — saved sampradaya to calculation method (2026-12-08)', () => {
  // The app saves tradition_subcategories keys; tradition_profiles has its own
  // slugs. Before this fix six of the ten Hindu choices matched no row, so the
  // method was 'unknown' and Janmashtami and Yogini Ekadashi showed no date.
  const resolveFor = async (
    sampradaya: string | null,
    tradition: string,
    traditionError: { code: string; message: string } | null = null,
  ) => {
    getApiUser.mockResolvedValue({
      user: { id: 'u1' },
      error: null,
      supabase: makeClient({ calendar_profile: 'gujarati_amanta', tradition, sampradaya }, null, traditionError),
    });
    return resolveRequestProfile(req(), { tradition: 'all', calendarProfile: '' });
  };

  it("looks up the app's 'iskcon' as gaudiya_iskcon, the Vaishnava method", async () => {
    const r = await resolveFor('iskcon', 'hindu');
    expect(r.sampradaya).toBe('iskcon');
    expect(r.context.displayedTraditionProfile).toBe('gaudiya_iskcon');
    expect(r.ekadashiMethod).toBe('vaishnava_suddha');
    expect(r.context.janmashtamiMethod).toBe('vaishnava_rohini');
  });

  it("uses the 'vaishnava' row for a plain Vaishnava choice", async () => {
    const r = await resolveFor('vaishnava', 'hindu');
    expect(r.context.displayedTraditionProfile).toBe('vaishnava');
    expect(r.ekadashiMethod).toBe('vaishnava_suddha');
  });

  it('keeps a sampradaya that has its own row', async () => {
    const r = await resolveFor('shaiva', 'hindu');
    expect(r.context.displayedTraditionProfile).toBe('shaiva');
    expect(r.ekadashiMethod).toBe('smarta');
  });

  it.each(['arya_samaj', 'veerashaiva', 'advaita_vedanta', 'other'])(
    "a Hindu '%s' with no row of its own falls back to unspecified (Smarta), not unknown",
    async (sampradaya) => {
      const r = await resolveFor(sampradaya, 'hindu');
      expect(r.sampradaya).toBe(sampradaya);
      expect(r.context.displayedTraditionProfile).toBe('unspecified');
      expect(r.ekadashiMethod).toBe('smarta');
      expect(r.context.janmashtamiMethod).toBe('smarta_nishita');
    },
  );

  it('does not give a non-Hindu sampradaya a Hindu method', async () => {
    const r = await resolveFor('khalsa', 'sikh');
    expect(r.ekadashiMethod).toBe('unknown');
  });

  it('a failed method read stays unknown, never the Smarta fallback', async () => {
    // Showing Smarta dates to someone who chose ISKCON because a read failed
    // would present the wrong date as theirs; unknown holds the date instead.
    const r = await resolveFor('iskcon', 'hindu', { code: '57014', message: 'canceling statement due to statement timeout' });
    expect(r.ekadashiMethod).not.toBe('smarta');
    expect(r.ekadashiMethod).not.toBe('vaishnava_suddha');
  });
});

describe('resolveRequestProfile — the lookup is unconditional', () => {
  beforeEach(() => {
    getApiUser.mockResolvedValue({
      user: { id: 'u1' },
      error: null,
      supabase: makeClient({ calendar_profile: 'gujarati_amanta', tradition: 'hindu', sampradaya: 'gaudiya_iskcon' }),
    });
  });

  it('still reads sampradaya when the caller passed profile AND tradition explicitly', async () => {
    // The old guard was `if (!calendarProfile || tradition === 'all')`, so this
    // exact combination skipped the lookup and returned sampradaya: null. A
    // caller cannot supply sampradaya via the query string, so there was no way
    // to get it at all.
    const r = await resolveRequestProfile(req(), { tradition: 'sikh', calendarProfile: 'tamil_solar' });
    expect(r.sampradaya).toBe('gaudiya_iskcon');
  });

  it('lets explicit query parameters win over the stored profile', async () => {
    const r = await resolveRequestProfile(req(), { tradition: 'sikh', calendarProfile: 'tamil_solar' });
    expect(r.calendarProfile).toBe('tamil_solar');
    expect(r.tradition).toBe('sikh');
  });

  it('never takes sampradaya from the request', async () => {
    // Guards the privacy property: one user must not be able to ask for
    // another's sampradaya, so it is profile-only by construction.
    const r = await resolveRequestProfile(
      req(),
      { tradition: 'all', calendarProfile: '', sampradaya: 'smarta' } as any,
    );
    expect(r.sampradaya).toBe('gaudiya_iskcon');
  });
});

describe('shiftDate', () => {
  it('shifts across month and year boundaries in UTC', () => {
    expect(shiftDate('2026-09-01', -1)).toBe('2026-08-31');
    expect(shiftDate('2026-12-28', 31)).toBe('2027-01-28');
    expect(shiftDate('2028-02-28', 1)).toBe('2028-02-29'); // leap year
  });
});

describe('spiritual-date timezone authority', () => {
  it('uses the stored profile timezone for authenticated requests', () => {
    expect(resolveSpiritualDateTimezone(
      { isAuthenticated: true, timezone: 'Asia/Kolkata' },
      'America/Los_Angeles',
    )).toBe('Asia/Kolkata');
  });

  it('uses the requested device timezone only for guests', () => {
    expect(resolveSpiritualDateTimezone(
      { isAuthenticated: false, timezone: null },
      'Europe/London',
    )).toBe('Europe/London');
  });

  it('fails closed when an authenticated profile has no timezone', () => {
    expect(resolveSpiritualDateTimezone(
      { isAuthenticated: true, timezone: null },
      'Asia/Kolkata',
    )).toBeNull();
  });
});

describe('failures are distinguished, not silently downgraded', () => {
  it('flags a supplied-but-invalid Bearer token instead of pretending it is a guest', async () => {
    // The whole point: a native client whose token expired was quietly served the
    // default calendar with no signal that it needed to refresh. It looked like a
    // guest, and a guest is a legitimate state, so nothing surfaced.
    getApiUser.mockResolvedValue({ user: null, error: new Error('bad jwt'), supabase: null });
    const r = await resolveRequestProfile(req({ bearer: true }), { tradition: 'all', calendarProfile: '' });
    expect(r.invalidCredentials).toBe(true);
    expect(r.isAuthenticated).toBe(false);
  });

  it('flags an invalid session cookie the same way', async () => {
    getApiUser.mockResolvedValue({ user: null, error: new Error('expired'), supabase: null });
    const r = await resolveRequestProfile(req({ cookie: true }), { tradition: 'all', calendarProfile: '' });
    expect(r.invalidCredentials).toBe(true);
  });

  it('does NOT flag a caller who sent no credentials at all', async () => {
    // The distinction that makes the flag useful: a real guest must still be
    // served, or the calendar stops being public.
    getApiUser.mockResolvedValue({ user: null, error: new Error('Unauthorized'), supabase: null });
    const r = await resolveRequestProfile(req(), { tradition: 'all', calendarProfile: '' });
    expect(r.invalidCredentials).toBe(false);
    expect(r.calendarProfile).toBe(DEFAULT_CALENDAR_PROFILE);
  });

  it('reports a profile READ failure rather than defaulting over it', async () => {
    // Returning legacy-ujjain here would present a guess as the user's own
    // setting, which is indistinguishable to the caller from a real answer.
    getApiUser.mockResolvedValue({
      user: { id: 'u1' },
      error: null,
      supabase: makeClientWithError({ code: '42501', message: 'permission denied' }),
    });
    const r = await resolveRequestProfile(req({ bearer: true }), { tradition: 'all', calendarProfile: '' });
    expect(r.profileError).toBeInstanceOf(Error);
  });

  it('treats "no profile row" as an ordinary state, not a failure', async () => {
    // PGRST116 is `.single()` finding nothing -- normal for a user who has chosen
    // nothing. Escalating it would 500 on a perfectly healthy account.
    getApiUser.mockResolvedValue({
      user: { id: 'u1' },
      error: null,
      supabase: makeClientWithError({ code: 'PGRST116', message: 'no rows' }),
    });
    const r = await resolveRequestProfile(req({ bearer: true }), { tradition: 'all', calendarProfile: '' });
    expect(r.profileError).toBeNull();
    expect(r.calendarProfile).toBe(DEFAULT_CALENDAR_PROFILE);
  });
});
