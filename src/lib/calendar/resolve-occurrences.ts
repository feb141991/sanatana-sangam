/**
 * Home's calendar rows for a person's own place, and the writer that fills a place the first time someone needs it.
 *
 * Festival dates depend on where they are worked out (sunrise, moonrise), so each place has its own rows. Hindu dates
 * are saved by save-hindu-calendar.ts, a whole year in one statement. The other traditions' dates are saved here with a
 * manifest and batches (materialisation-batch.ts): isYearMaterialized compares what a run said it would write with what
 * it finished, because rows alone cannot show that one is missing.
 */
import { after } from 'next/server';
import { calculateObservancesForYear, RULE_ENGINE_VERSION } from './engine';
import { sgpcProofToAdd } from './regional-calendar-provenance';
import { CALENDAR_OCCURRENCE_SELECT } from './occurrence-reader';
import { hinduCalendarVersion } from './hindu-calendar';
import { COPIED_HOLD, readMainCalendarHolds } from './main-calendar-holds';
import { isVaishnavaReading } from './own-reading';
import { isHinduObservance } from './rules';
import { isHinduCalendarSaved, saveHinduCalendar } from './save-hindu-calendar';
import {
  openBatch,
  buildSeriesInstanceKey,
  closeBatch,
  canonicalMaterializationIdentityKey,
  canonicalMaterializationIdentitySetHash,
  currentMaterializationProvenance,
  type MaterialisationIdentity,
} from './materialisation-batch';
import type { LocationInput } from '@sangam/panchang-engine';
import { DEFAULT_CALENDAR_RESPONSE_LOCATION, whereCalculationPlace } from './response-location';

// The profile of the reference calendar.
const REFERENCE_PROFILE = 'legacy-ujjain';

export interface OccurrenceDefinitionJoin {
  slug: string;
  display_name: string;
  display_name_local: string | null;
  display_name_pa: string | null;
  emoji: string | null;
  description: string | null;
  description_local: string | null;
  description_pa: string | null;
  kind: string;
  tradition: string;
  route_kind: string | null;
  route_slug: string | null;
  active: boolean;
}

export interface ResolvedOccurrenceRow extends Record<string, unknown> {
  date: string;
  review_status?: string | null;
  verification_status?: string | null;
  final_date_source?: string | null;
  calendar_profile?: string | null;
  series_instance_key?: string | null;
  variant_key?: string | null;
  calculation_version?: string | null;
  observance_definitions: OccurrenceDefinitionJoin;
}

interface MaterializedOccurrenceRow {
  definition_id: string;
  year: number;
  date: string;
  occurrence_date: string;
  calendar_profile: string;
  spiritual_tradition: string | null;
  variant_key: string;
  computed_latitude: number;
  computed_longitude: number;
  computed_timezone: string;
  calculated_by: string;
  final_date_source: string;
  series_instance_key?: string;
}

function occurrenceTrustScore(row: ResolvedOccurrenceRow, exactProfile: string): number {
  let score = 0;
  if (row.review_status === 'reviewed') score += 8;
  if (row.verification_status === 'verified') score += 8;
  if (row.final_date_source === 'manual_override') score += 7;
  if (row.final_date_source === 'calculation_engine_reviewed') score += 6;
  if (row.calendar_profile === exactProfile) score += 2;
  if (row.calendar_profile === REFERENCE_PROFILE) score += 1;
  if (row.final_date_source === 'legacy_seed') score -= 3;
  return score;
}

// Two places or calendar methods can put one occurrence a day or two apart. Recurring observances repeat no sooner than
// a week, so rows further apart than this are separate occurrences.
const SAME_OCCURRENCE_DAYS = 2;

// Eight for the rail, and room for the other tradition's day of an Ekadashi or two, which the person does not see.
const HOME_ROWS = 10;

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function presentationMergeKey(row: ResolvedOccurrenceRow): string {
  const definition = row.observance_definitions;
  const slug = definition?.slug?.trim() || 'unknown';
  const kind = definition?.kind?.trim() || 'unknown';

  // Home's observance rail is a compact presentation surface, not a full
  // audit view. If a sparse location bucket and the canonical calendar bucket
  // disagree on a recurring observance by one civil day, show the more trusted
  // source once rather than surfacing duplicate Pradosh/Ekadashi cards.
  return `${kind}:${slug}`;
}

function mergeOccurrenceRows({
  exactRows,
  canonicalRows,
  exactProfile,
}: {
  exactRows: ResolvedOccurrenceRow[];
  canonicalRows: ResolvedOccurrenceRow[];
  exactProfile: string;
}): ResolvedOccurrenceRow[] {
  const byKey = new Map<string, ResolvedOccurrenceRow[]>();
  for (const row of [...exactRows, ...canonicalRows]) {
    const key = presentationMergeKey(row);
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }

  const shown = [...byKey.values()].flatMap((rows) => {
    // Trust only decides between readings of the next occurrence. A later month's row, however well reviewed,
    // must not replace the date the viewer's own place has today.
    const first = rows.reduce((earliest, row) => (row.date.localeCompare(earliest.date) < 0 ? row : earliest));
    const inReach = rows.filter((row) => daysBetween(first.date, row.date) <= SAME_OCCURRENCE_DAYS);
    // One generator dates Hindu days for every place, so the viewer's own place has the right one. The reference
    // calendar fills in only what that place does not hold.
    const own = isHinduObservance(first.observance_definitions?.slug ?? '') ? inReach.filter((row) => exactRows.includes(row)) : [];
    const nextOccurrence = own.length > 0 ? own : inReach;
    const best = nextOccurrence.reduce((best, row) => {
      const rowScore = occurrenceTrustScore(row, exactProfile);
      const bestScore = occurrenceTrustScore(best, exactProfile);
      return rowScore > bestScore || (rowScore === bestScore && row.date.localeCompare(best.date) < 0) ? row : best;
    });
    // The Smarta and the Vaishnava day of one source stay together: the formatter shows each person theirs.
    const other = nextOccurrence.find((row) =>
      exactRows.includes(row) === exactRows.includes(best) && isVaishnavaReading(row) !== isVaishnavaReading(best));
    return other ? [best, other] : [best];
  });

  return shown
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, HOME_ROWS);
}

/**
 * Every distinct (definition, tradition, variant) identity present in a set
 * of computed rows, for this (year, calendarProfile, location) -- what a
 * materialisation manifest/batch set opens against. `slug` is carried only
 * for openBatch's `MaterialisationIdentity.slug` field (display/debugging);
 * `definitionId` is the real key.
 */
function identitiesForRows(
  rows: MaterializedOccurrenceRow[],
  slugByDefinitionId: Map<string, string>,
): MaterialisationIdentity[] {
  const seen = new Map<string, MaterialisationIdentity>();
  for (const row of rows) {
    const identity: MaterialisationIdentity = {
      definitionId: row.definition_id,
      slug: slugByDefinitionId.get(row.definition_id) ?? row.definition_id,
      year: row.year,
      calendarProfile: row.calendar_profile,
      spiritualTradition: row.spiritual_tradition,
      variantKey: row.variant_key,
      lat: row.computed_latitude,
      lon: row.computed_longitude,
      tz: row.computed_timezone,
    };
    seen.set(canonicalMaterializationIdentityKey(identity), identity);
  }
  return [...seen.values()];
}

/**
 * Whether the dates of every tradition but the Hindu one are FULLY
 * materialized for a (year, calendarProfile, location) -- every identity it was expected to produce has a
 * `'complete'` batch, verified against a manifest recorded at write time,
 * not inferred from whichever batch rows happen to exist.
 *
 * A small, fixed number of indexed reads -- never an annual astronomy
 * recomputation -- preserving "the usual Home request is always a read".
 *
 * Exported so both `getOrMaterializeOccurrences` (below) and the cron's
 * discovery passes can share the exact same completeness definition.
 */
export async function isYearMaterialized({
  supabase,
  year,
  calendarProfile,
  location,
}: {
  supabase: any;
  year: number;
  calendarProfile: string;
  location: LocationInput;
}): Promise<boolean> {
  const { data: manifest, error: manifestError } = await supabase
    .from('observance_materialisation_manifests')
    .select('status, expected_identity_count, expected_identity_hash, engine_version, rule_version, astronomy_version, day_boundary_version')
    .eq('year', year)
    .eq('calendar_profile', calendarProfile)
    .eq('computed_latitude', location.lat)
    .eq('computed_longitude', location.lon)
    .eq('computed_timezone', location.tz)
    .maybeSingle();
  if (manifestError) throw manifestError;
  if (!manifest || manifest.status !== 'complete') return false;

  const current = currentMaterializationProvenance(RULE_ENGINE_VERSION);
  if (
    manifest.engine_version !== current.engineVersion ||
    manifest.rule_version !== current.ruleVersion ||
    manifest.astronomy_version !== current.astronomyVersion ||
    manifest.day_boundary_version !== current.dayBoundaryVersion
  ) {
    return false; // stale provenance -- a calculation input changed since this manifest was written
  }

  const { data: completeBatches, error: batchesError } = await supabase
    .from('observance_materialisation_batches')
    .select('definition_id, spiritual_tradition, variant_key')
    .eq('year', year)
    .eq('calendar_profile', calendarProfile)
    .eq('computed_latitude', location.lat)
    .eq('computed_longitude', location.lon)
    .eq('computed_timezone', location.tz)
    .eq('status', 'complete');
  if (batchesError) throw batchesError;

  const rows = completeBatches ?? [];
  if (rows.length !== manifest.expected_identity_count) return false;

  const liveHash = canonicalMaterializationIdentitySetHash(
    rows.map((r: any) => ({
      definitionId: r.definition_id,
      year,
      calendarProfile,
      spiritualTradition: r.spiritual_tradition,
      variantKey: r.variant_key,
      lat: location.lat,
      lon: location.lon,
      tz: location.tz,
    })),
  );
  return liveHash === manifest.expected_identity_hash;
}

/**
 * The reference calendar belongs to the daily writer. This writer names readings differently, so beside
 * that writer's rows it would add a second date and overwrite who settled the first. It fills a year of
 * the reference calendar only when nothing at all is stored for it.
 */
async function isKeptByTheDailyWriter({
  supabase,
  year,
  calendarProfile,
  location,
}: {
  supabase: any;
  year: number;
  calendarProfile: string;
  location: LocationInput;
}): Promise<boolean> {
  const reference = DEFAULT_CALENDAR_RESPONSE_LOCATION;
  if (calendarProfile !== 'legacy-ujjain' || location.lat !== reference.latitude
    || location.lon !== reference.longitude || location.tz !== reference.timezone) return false;
  const { data, error } = await whereCalculationPlace(
    supabase.from('observance_occurrences').select('id').eq('year', year).eq('calendar_profile', calendarProfile),
    null,
  ).limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

/**
 * Makes sure a year is stored for a calendar profile and a place, writing only what is missing or out of date. The
 * daily job calls it for the places people have saved, and Home for a place it has no dates for.
 */
export async function ensureYearMaterialized(args: {
  supabase: any;
  year: number;
  calendarProfile: string;
  location: LocationInput;
}): Promise<void> {
  // The others first: they are left alone at the reference place once anything is stored there.
  await ensureOtherTraditions(args);
  const { location: place, ...rest } = args;
  if (!await isHinduCalendarSaved({ ...rest, place })) await saveHinduCalendar({ ...rest, place });
}

/** Whether ensureYearMaterialized would have nothing to do. A few small reads. */
async function isYearStored(args: Parameters<typeof ensureYearMaterialized>[0]): Promise<boolean> {
  const { location: place, ...rest } = args;
  const [others, hindu] = await Promise.all([
    isYearMaterialized(args).then(async done => done || isKeptByTheDailyWriter(args)),
    isHinduCalendarSaved({ ...rest, place }),
  ]);
  return others && hindu;
}

/**
 * The dates of every tradition but the Hindu one. Opens each name's batch before writing any row, so a run that dies
 * half way leaves a gap that shows, and records in the manifest what it expected to write.
 */
async function ensureOtherTraditions({
  supabase,
  year,
  calendarProfile,
  location,
}: {
  supabase: any;
  year: number;
  calendarProfile: string;
  location: LocationInput;
}): Promise<void> {
  if (await isYearMaterialized({ supabase, year, calendarProfile, location })) return;
  if (await isKeptByTheDailyWriter({ supabase, year, calendarProfile, location })) return;

  const { data: definitions, error: defsError } = await supabase
    .from('observance_definitions')
    .select('id, slug')
    .eq('active', true);
  if (defsError) throw defsError;

  const definitionIdBySlug = new Map<string, string>();
  const slugByDefinitionId = new Map<string, string>();
  for (const def of definitions ?? []) {
    definitionIdBySlug.set(def.slug, def.id);
    slugByDefinitionId.set(def.id, def.slug);
  }

  const calculated = calculateObservancesForYear(year, location).filter(occ => !isHinduObservance(occ.slug));

  // One row per stored identity: Postgres refuses a statement that names the same row twice.
  const rowsByKey = new Map<string, MaterializedOccurrenceRow>();
  function buildRow(occ: (typeof calculated)[number]) {
    const definitionId = definitionIdBySlug.get(occ.slug);
    if (!definitionId) return null;
    const variantKey = occ.ruleKey.includes('::') ? occ.ruleKey.split('::')[1] : 'legacy-default';
    return {
      definition_id: definitionId,
      year,
      date: occ.date,
      occurrence_date: occ.date,
      calendar_profile: calendarProfile,
      spiritual_tradition: null,
      variant_key: variantKey,
      computed_latitude: location.lat,
      computed_longitude: location.lon,
      computed_timezone: location.tz,
      calculated_by: 'lazy_materialize_on_read',
      final_date_source: 'calculation_engine',
      series_instance_key: buildSeriesInstanceKey({
        slug: occ.slug,
        year,
        calendarProfile,
        lat: location.lat,
        lon: location.lon,
        tz: location.tz,
        instanceAnchor: occ.instanceAnchor ?? occ.date,
      }),
    };
  }
  for (const occ of calculated) {
    const row = buildRow(occ);
    if (!row) continue;
    const key = `${row.definition_id}|${row.year}|${row.calendar_profile}|${row.occurrence_date}|${row.variant_key}|${row.computed_latitude}|${row.computed_longitude}|${row.computed_timezone}`;
    rowsByKey.set(key, row);
  }
  const rows = Array.from(rowsByKey.values());

  if (rows.length === 0) return;

  // Read before anything is written: without it a day the main calendar holds would be published here.
  const main = await readMainCalendarHolds(supabase, [year]);
  const isHeld = (row: MaterializedOccurrenceRow) => main.holds(slugByDefinitionId.get(row.definition_id) ?? '', row);

  const identities = identitiesForRows(rows, slugByDefinitionId);
  const expectedIdentityCount = identities.length;
  const expectedIdentityHash = canonicalMaterializationIdentitySetHash(identities);
  const provenance = currentMaterializationProvenance(RULE_ENGINE_VERSION);

  // Manifest recorded BEFORE any batch opens or any row writes -- this is the
  // fact "how many identities, and which ones, did this run expect" that no
  // later inspection of batch/occurrence rows alone can reconstruct.
  const { error: manifestUpsertError } = await supabase
    .from('observance_materialisation_manifests')
    .upsert(
      {
        year,
        calendar_profile: calendarProfile,
        computed_latitude: location.lat,
        computed_longitude: location.lon,
        computed_timezone: location.tz,
        expected_identity_count: expectedIdentityCount,
        expected_identity_hash: expectedIdentityHash,
        engine_version: provenance.engineVersion,
        rule_version: provenance.ruleVersion,
        astronomy_version: provenance.astronomyVersion,
        day_boundary_version: provenance.dayBoundaryVersion,
        status: 'pending',
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'year,calendar_profile,computed_latitude,computed_longitude,computed_timezone',
      },
    );
  if (manifestUpsertError) throw manifestUpsertError;

  // Open EVERY expected identity's batch before writing ANY occurrence row --
  // the same discipline commitOccurrencesWithBatches uses for the heavy path.
  // A crash between opening the first identity and writing leaves the
  // not-yet-written identities visibly 'partial', so the set fails closed
  // instead of looking complete merely because the missing variant has no
  // row to reference.
  const batchIdByIdentityKey = new Map<string, string>();
  const rowsByIdentityKey = new Map<string, MaterializedOccurrenceRow[]>();
  for (const row of rows) {
    const key = canonicalMaterializationIdentityKey({
      definitionId: row.definition_id,
      year: row.year,
      calendarProfile: row.calendar_profile,
      spiritualTradition: row.spiritual_tradition,
      variantKey: row.variant_key,
      lat: row.computed_latitude,
      lon: row.computed_longitude,
      tz: row.computed_timezone,
    });
    if (!rowsByIdentityKey.has(key)) rowsByIdentityKey.set(key, []);
    rowsByIdentityKey.get(key)!.push(row);
  }

  for (const identity of identities) {
    const key = canonicalMaterializationIdentityKey(identity);
    const expected = rowsByIdentityKey.get(key)?.length ?? 0;
    const batchId = await openBatch(supabase, identity, expected, {
      engine: provenance.engineVersion,
      rule: provenance.ruleVersion,
      astronomy: provenance.astronomyVersion,
      dayBoundary: provenance.dayBoundaryVersion,
    });
    batchIdByIdentityKey.set(key, batchId);
  }

  // Upsert against the location-qualified identity index -- a failed write
  // here must not fail the read; the caller falls back to computed-but-
  // uncached data (via the in-memory `calculated` results) if this throws.
  let manifestFinalStatus: 'complete' | 'partial' | 'failed' = 'complete';
  try {
    const save = async (toSave: MaterializedOccurrenceRow[], settings = {}) => {
      if (toSave.length === 0) return;
      const { error } = await supabase.from('observance_occurrences').upsert(toSave, {
        onConflict: 'definition_id,year,calendar_profile,occurrence_date,variant_key,computed_latitude,computed_longitude,computed_timezone',
        ...settings,
      });
      if (error) throw error;
    };
    await save(rows.filter(row => !isHeld(row)));
    // Only where nothing is stored: a stored row may be held or settled for a reason of its own. The daily job
    // (copyMainCalendarHolds) brings the stored ones in line.
    await save(rows.filter(isHeld).map(row => ({ ...row, ...COPIED_HOLD })), { ignoreDuplicates: true });

    for (const [key, batchId] of batchIdByIdentityKey) {
      const produced = rowsByIdentityKey.get(key)?.length ?? 0;
      const expected = produced; // this insert-only path never writes fewer than it claimed
      const status = await closeBatch(supabase, batchId, produced, expected);
      if (status !== 'complete') manifestFinalStatus = 'partial';
    }

    // A failure here leaves the manifest 'partial', so the next read materialises again.
    try {
      await addMissingSgpcProof(supabase, rows, slugByDefinitionId);
    } catch (proofError) {
      console.error('[resolve-occurrences] SGPC proof write failed', proofError);
      manifestFinalStatus = 'partial';
    }
  } catch (err) {
    for (const [, batchId] of batchIdByIdentityKey) {
      await closeBatch(supabase, batchId, 0, rows.length, String(err)).catch(() => {});
    }
    manifestFinalStatus = 'failed';
    await supabase
      .from('observance_materialisation_manifests')
      .update({ status: manifestFinalStatus, updated_at: new Date().toISOString() })
      .eq('year', year)
      .eq('calendar_profile', calendarProfile)
      .eq('computed_latitude', location.lat)
      .eq('computed_longitude', location.lon)
      .eq('computed_timezone', location.tz);
    throw err;
  }

  await supabase
    .from('observance_materialisation_manifests')
    .update({ status: manifestFinalStatus, updated_at: new Date().toISOString() })
    .eq('year', year)
    .eq('calendar_profile', calendarProfile)
    .eq('computed_latitude', location.lat)
    .eq('computed_longitude', location.lon)
    .eq('computed_timezone', location.tz);
}

function holdsAnOlderHinduCalendar(rows: ResolvedOccurrenceRow[]): boolean {
  const hindu = rows.filter(row => isHinduObservance(row.observance_definitions?.slug));
  return hindu.length > 0 && !hindu.some(row => row.calculation_version === hinduCalendarVersion());
}

/**
 * The upsert above sends no source_provenance, because it would overwrite what a stored row already carries. A Sikh row
 * saved that way is hidden by the SGPC check on every read, so the proof is added afterwards: only to a row that has
 * none, and never to a locked or manually overridden one.
 */
async function addMissingSgpcProof(
  supabase: any,
  rows: MaterializedOccurrenceRow[],
  slugByDefinitionId: Map<string, string>,
): Promise<void> {
  const slugOf = (definitionId: string) => slugByDefinitionId.get(definitionId) ?? '';
  const printed = rows.filter(row => sgpcProofToAdd(slugOf(row.definition_id), row.date, null));
  if (printed.length === 0) return;

  // Every row of one run shares the year, profile and location.
  const [first] = printed;
  const { data, error } = await supabase
    .from('observance_occurrences')
    .select('id, definition_id, date, source_provenance, manual_date_override, locked_for_regeneration')
    .in('definition_id', [...new Set(printed.map(row => row.definition_id))])
    .eq('year', first.year)
    .eq('calendar_profile', first.calendar_profile)
    .eq('computed_latitude', first.computed_latitude)
    .eq('computed_longitude', first.computed_longitude)
    .eq('computed_timezone', first.computed_timezone);
  if (error) throw error;

  for (const stored of data ?? []) {
    if (stored.locked_for_regeneration || stored.manual_date_override) continue;
    const sourceProvenance = sgpcProofToAdd(slugOf(stored.definition_id), stored.date, stored.source_provenance);
    if (!sourceProvenance) continue;
    const { error: updateError } = await supabase
      .from('observance_occurrences')
      .update({ source_provenance: sourceProvenance })
      .eq('id', stored.id);
    if (updateError) throw updateError;
  }
}

/**
 * Home's read path calls this on every request. It must never block on a
 * DB write or an annual astronomy calculation (see the Home/Mandali
 * performance review this function's rewrite came out of) -- so unlike the
 * old implementation, this no longer awaits `ensureYearMaterialized` before
 * querying. It reads whatever is already materialized for this exact
 * (calendarProfile, location) combination and returns immediately, along
 * with whether materialization is known to be pending for the requested
 * years -- callers (home-summary) use this to report an honest
 * `calendarStatus` instead of treating "no rows yet" as "nothing to show".
 *
 * The rows hold both the Smarta and the Vaishnava day, and run up to three days past `toDate`: callers pass them
 * through ownReading() and keep to their own window.
 */
export async function getOrMaterializeOccurrences({
  supabase,
  fromDate,
  toDate,
  tradition,
  calendarScope,
  calendarProfile,
  location,
}: {
  supabase: any;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  tradition: string;
  calendarScope: string | null;
  calendarProfile: string;
  location: LocationInput;
}): Promise<{ rows: ResolvedOccurrenceRow[]; materializationPending: boolean }> {
  const fromYear = Number(fromDate.slice(0, 4));
  const toYear = Number(toDate.slice(0, 4));
  const years = fromYear === toYear ? [fromYear] : [fromYear, toYear];
  // A Vaishnava day falls just after the Smarta one: read past the window, or its last day looks like everybody's.
  const readTo = new Date(Date.parse(toDate) + 3 * 86_400_000).toISOString().slice(0, 10);

  let exactQuery = supabase
    .from('observance_occurrences')
    .select(CALENDAR_OCCURRENCE_SELECT)
    .gte('date', fromDate)
    .lte('date', readTo)
    .eq('observance_definitions.active', true)
    .in('observance_definitions.tradition', [tradition, 'all'])
    .eq('publication_status', 'published')
    .eq('calendar_profile', calendarProfile)
    .eq('computed_latitude', location.lat)
    .eq('computed_longitude', location.lon)
    .eq('computed_timezone', location.tz);

  let canonicalQuery = supabase
    .from('observance_occurrences')
    .select(CALENDAR_OCCURRENCE_SELECT)
    .gte('date', fromDate)
    .lte('date', readTo)
    .eq('observance_definitions.active', true)
    .in('observance_definitions.tradition', [tradition, 'all'])
    .eq('publication_status', 'published')
    .eq('calendar_profile', REFERENCE_PROFILE);

  if (calendarScope === 'major_only') {
    exactQuery = exactQuery.in('observance_definitions.kind', ['major', 'vrat']);
    canonicalQuery = canonicalQuery.in('observance_definitions.kind', ['major', 'vrat']);
  }
  // Every stored place has its own legacy-ujjain rows: without this the eight canonical rows were other cities' dates.
  canonicalQuery = whereCalculationPlace(canonicalQuery, null);

  const [
    { data: exactData, error: exactError },
    { data: canonicalData, error: canonicalError },
  ] = await Promise.all([
    exactQuery.order('date', { ascending: true }).limit(HOME_ROWS),
    canonicalQuery.order('date', { ascending: true }).limit(HOME_ROWS),
  ]);
  if (exactError) throw exactError;
  if (canonicalError) throw canonicalError;

  const exactRows = (exactData ?? []) as ResolvedOccurrenceRow[];
  const canonicalRows = (canonicalData ?? []) as ResolvedOccurrenceRow[];
  const rows = mergeOccurrenceRows({ exactRows, canonicalRows, exactProfile: calendarProfile });

  let materializationPending = false;
  // Nothing found for this place: a year may never have been saved for it, or the window may simply be empty. Or the
  // place holds Hindu dates worked out by older rules: they are shown now, and the new ones next time.
  if (exactRows.length === 0 || holdsAnOlderHinduCalendar(exactRows)) {
    for (const year of years) {
      const args = { supabase, year, calendarProfile, location };
      if (await isYearStored(args)) continue;
      materializationPending = true;
      // after() keeps this alive once the response is sent, which a bare promise is not on Vercel. An attempt that is
      // cut short is made again by the next visit or the daily job.
      after(() => ensureYearMaterialized(args).catch((err) => {
        console.error(`[resolve-occurrences] background materialize failed for year ${year}, profile ${calendarProfile}:`, err);
      }));
    }
  }

  return { rows, materializationPending: rows.length === 0 && materializationPending };
}
