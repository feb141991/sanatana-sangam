/**
 * Saves the Hindu calendar (hindu-calendar.ts) for a year, a calendar profile and a place. This is the only writer of
 * Hindu dates: the daily job, the admin button and a place opened in the app all come here.
 *
 * After a save the stored days, from today on, are the generator's and nothing else:
 *   - a day that is already stored keeps its row, and with it any approval a person gave it;
 *   - a day a person fixed by hand (isFixedByPerson) stays, and the generator's own day for it is left out;
 *   - every other stored day is deleted;
 *   - days before today are history and are not touched.
 *
 * The year is written in one statement, so a reader sees all of it or none of it. That is why Hindu rows need no
 * batches or manifests (materialisation-batch.ts); the other traditions' rows still do. The old day is deleted only
 * after the new one is in.
 */
import { randomUUID } from 'node:crypto';
import { isFixedByPerson, WRITER_FESTIVAL_NOTE, WRITER_REVIEW_NOTE } from './hand-decided';
import { buildHinduCalendar, hinduCalendarVersion, type HinduCalendarDay } from './hindu-calendar';
import { buildSeriesInstanceKey } from './materialisation-batch';
import { isVaishnavaReading } from './own-reading';
import { readAllRows } from './read-all-rows';
import { regionalCalendarProvenanceFor } from './regional-calendar-provenance';
import { isHinduObservance } from './rules';

export interface CalendarPlace { lat: number; lon: number; tz: string }

const REFERENCE_PLACE: CalendarPlace = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
const WRITER = 'hindu_calendar';

/** A year at one place holds about 250 days. Far fewer means something broke, and must not empty the calendar. */
const FEWEST_DAYS = 200;

/**
 * Approved for reminders as they are generated: the fasts that come round every month, the named Ekadashis (founder
 * decision, 24 December 2026) and the festivals below (27 December 2026). Every other name waits for a person's approval
 * in the admin pages: the separate days of Navratri and Ganeshotsav, the shraddha days, the monthly sankrantis and the
 * Shravan Mondays and Tuesdays, which North India starts two weeks before this calendar does.
 */
const APPROVED_FASTS = new Set([
  'ekadashi', 'pradosh-vrat', 'purnima-vrat', 'amavasya-vrat', 'vinayaka-chaturthi', 'sankashti-chaturthi',
]);
export const APPROVED_FESTIVALS: ReadonlySet<string> = new Set([
  'makar-sankranti', 'vasant-panchami', 'ratha-saptami', 'ganesh-jayanti', 'maha-shivaratri', 'holi', 'rangwali-holi',
  'ugadi', 'gudi-padwa', 'ram-navami', 'hanuman-jayanti', 'parashurama-jayanti', 'akshaya-tritiya', 'narasimha-jayanti',
  'shani-jayanti', 'ganga-dashahara', 'guru-purnima', 'raksha-bandhan', 'krishna-janmashtami', 'hartalika-teej',
  'ganesh-chaturthi', 'rishi-panchami', 'radha-ashtami', 'onam', 'anant-chaturdashi-ganesh-visarjan', 'navratri-begins',
  'durga-ashtami', 'maha-navami', 'dussehra', 'sharad-purnima', 'karva-chauth', 'ahoi-ashtami', 'dhanteras',
  'naraka-chaturdashi', 'diwali', 'govardhan-puja', 'bhai-dooj', 'chhath-nahay-khay', 'chhath-puja', 'kartik-purnima',
  'vivah-panchami', 'gita-jayanti', 'datta-jayanti',
]);
export const isApprovedForReminders = (slug: string) =>
  APPROVED_FASTS.has(slug) || slug.endsWith('-ekadashi') || APPROVED_FESTIVALS.has(slug);

/** What a person or an admin page can change on a row. A stored day keeps all of it. */
const APPROVAL_COLUMNS = [
  'final_date_source', 'review_status', 'reviewed_at', 'review_notes', 'verification_status', 'verification_note',
  'verification_confidence', 'verification_run_at', 'suggested_date', 'audit_status', 'audit_failure_reason',
  'audit_retry_count', 'last_audited_at', 'publication_status', 'manual_date_override', 'manual_override_reason',
  'locked_for_regeneration',
] as const;

export interface StoredDay {
  id: string;
  slug: string;
  definition_id: string;
  date: string;
  variant_key: string | null;
  calculated_by: string | null;
  calculation_version: string | null;
  [column: string]: unknown;
}

export interface SavePlan {
  /** A generated day, and the row it goes into when that day is stored already. */
  write: Array<{ day: HinduCalendarDay; into?: StoredDay }>;
  remove: StoredDay[];
  /** Fixed by a person: left exactly as stored. */
  fixed: StoredDay[];
}

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const sameReading = (a: { variant_key?: string | null }, b: { variant_key?: string | null }) =>
  isVaishnavaReading(a) === isVaishnavaReading(b);

/** Decides, without writing anything, what a save would do. `stored` is every Hindu row of the year at the place. */
export function planHinduSave(calendar: readonly HinduCalendarDay[], stored: readonly StoredDay[], today: string): SavePlan {
  // A place with nothing stored gets its whole year. After that, days gone by are left alone.
  const from = stored.length > 0 ? today : '';
  const rows = stored.filter(row => row.date >= from);
  const fixed = rows.filter(isFixedByPerson);

  // A fixed day stands for the generator's nearest day of that name: this month's fast, or the festival of the year.
  const replaced = new Set<HinduCalendarDay>();
  for (const row of fixed) {
    const reach = (day: HinduCalendarDay) => (day.recurring ? 3 : 35);
    const nearest = calendar
      .filter(day => day.slug === row.slug && sameReading(day, row) && daysApart(day.date, row.date) <= reach(day))
      .sort((a, b) => daysApart(a.date, row.date) - daysApart(b.date, row.date))[0];
    if (nearest) replaced.add(nearest);
  }

  const free = new Set(rows.filter(row => !isFixedByPerson(row)));
  const write: SavePlan['write'] = [];
  for (const day of calendar) {
    if (day.date < from || replaced.has(day)) continue;
    const onDay = [...free].filter(row => row.slug === day.slug && row.date === day.date && sameReading(row, day));
    const into = onDay.find(row => row.variant_key === day.variant_key)
      ?? onDay.find(row => row.review_status === 'reviewed')
      ?? onDay[0];
    if (into) free.delete(into);
    write.push({ day, into });
  }
  return { write, remove: [...free], fixed };
}

function approval(slug: string, stored: StoredDay | undefined, now: string): Record<string, unknown> {
  // Hidden rows were hidden because their old date was in doubt. The day is the generator's now, so it is shown; a
  // person's own hold is a lock, and a locked row never gets here.
  const kept = stored ? Object.fromEntries(APPROVAL_COLUMNS.map(column => [column, stored[column] ?? null])) : {};
  const plain = {
    review_status: null, reviewed_at: null, review_notes: null, verification_status: 'not_checked', verification_note: null,
    verification_confidence: null, verification_run_at: null, suggested_date: null, audit_status: 'not_run',
    audit_failure_reason: null, audit_retry_count: 0, last_audited_at: null, manual_date_override: null,
    manual_override_reason: null, locked_for_regeneration: false,
  };
  const wasHidden = stored != null && stored.publication_status !== 'published';
  const marks = { ...plain, ...(wasHidden ? {} : kept), publication_status: 'published' };
  if (!isApprovedForReminders(slug)) return { ...marks, final_date_source: 'calculation_engine' };
  if (marks.review_status === 'reviewed' && marks.verification_status === 'verified' && marks.audit_status === 'completed') {
    return { ...marks, final_date_source: 'calculation_engine_reviewed' };
  }
  return {
    ...marks,
    final_date_source: 'calculation_engine_reviewed',
    review_status: 'reviewed', reviewed_at: now, review_notes: APPROVED_FESTIVALS.has(slug) ? WRITER_FESTIVAL_NOTE : WRITER_REVIEW_NOTE,
    verification_status: 'verified', verification_confidence: 'medium', verification_run_at: now,
    verification_note: APPROVED_FESTIVALS.has(slug)
      ? 'Day from the Hindu calendar generator, for a festival the founder approved for every year.'
      : 'Recurring fast from the Hindu calendar generator.',
    audit_status: 'completed', audit_failure_reason: null, last_audited_at: now,
  };
}

/** The place's own date today, so a day is history only once it is over there. */
const todayAt = (tz: string, now: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

interface CalendarYear { supabase: any; year: number; calendarProfile: string; place: CalendarPlace }

const ofThePlace = (query: any, { year, calendarProfile, place }: CalendarYear) => query
  .eq('year', year).eq('calendar_profile', calendarProfile)
  .eq('computed_latitude', place.lat).eq('computed_longitude', place.lon).eq('computed_timezone', place.tz);

async function storedHinduDays(where: CalendarYear): Promise<StoredDay[]> {
  const rows = await readAllRows<any>((from, to) => ofThePlace(where.supabase
    .from('observance_occurrences')
    .select(`id, definition_id, date, variant_key, calculated_by, calculation_version, ${APPROVAL_COLUMNS.join(', ')}, observance_definitions!inner(slug)`), where)
    .order('id').range(from, to));
  return rows
    .map(({ observance_definitions: joined, ...row }): StoredDay => ({
      ...row, slug: (Array.isArray(joined) ? joined[0] : joined)?.slug,
    }))
    .filter(row => isHinduObservance(row.slug));
}

export interface HinduSaveResult {
  year: number;
  days: number;
  added: number;
  kept: number;
  removed: number;
  fixedByPerson: number;
  /** Names the generator gives that have no definition in the database, so they cannot be stored. */
  noDefinition: string[];
}

export async function saveHinduCalendar({
  supabase, year, calendarProfile = 'legacy-ujjain', place = REFERENCE_PLACE, commit = true, now = new Date(),
}: {
  supabase: any;
  year: number;
  calendarProfile?: string;
  place?: CalendarPlace;
  commit?: boolean;
  now?: Date;
}): Promise<HinduSaveResult> {
  const calendar = buildHinduCalendar(year, place);
  if (calendar.length < FEWEST_DAYS) {
    throw new Error(`The Hindu calendar for ${year} came out with ${calendar.length} days; nothing was saved.`);
  }

  const { data: definitions, error: definitionsError } = await supabase
    .from('observance_definitions').select('id, slug').eq('active', true);
  if (definitionsError) throw definitionsError;
  const definitionId = new Map<string, string>((definitions ?? []).map((d: any) => [d.slug, d.id]));

  const where = { supabase, year, calendarProfile, place };
  const stored = await storedHinduDays(where);
  const plan = planHinduSave(calendar.filter(day => definitionId.has(day.slug)), stored, todayAt(place.tz, now));
  const result: HinduSaveResult = {
    year,
    days: plan.write.length + plan.fixed.length,
    added: plan.write.filter(item => !item.into).length,
    kept: plan.write.filter(item => item.into).length,
    removed: plan.remove.length,
    fixedByPerson: plan.fixed.length,
    noDefinition: [...new Set(calendar.map(day => day.slug).filter(slug => !definitionId.has(slug)))],
  };
  if (!commit) return result;

  const savedAt = now.toISOString();
  const rows = plan.write.map(({ day, into }) => ({
    id: into?.id ?? randomUUID(),
    definition_id: definitionId.get(day.slug),
    year,
    date: day.date,
    occurrence_date: day.date,
    calendar_profile: calendarProfile,
    computed_latitude: place.lat,
    computed_longitude: place.lon,
    computed_timezone: place.tz,
    spiritual_tradition: null,
    variant_key: day.variant_key,
    is_primary_variant: day.is_primary_variant,
    reasons: day.reasons ?? null,
    diagnostics: day.diagnostics ?? null,
    source_refs: day.source_refs ?? null,
    source_provenance: { source_name: WRITER, source_kind: 'curated', ...regionalCalendarProvenanceFor(day.slug, day.date) },
    calculated_by: WRITER,
    calculation_version: hinduCalendarVersion(),
    rule_version: '1.0.0',
    astronomy_version: '1.0.0',
    day_boundary_version: '1.0.0',
    batch_id: null,
    // Joins the two readings of one occasion, and keeps apart two of the same name in one year.
    series_instance_key: buildSeriesInstanceKey({
      slug: day.slug, year, calendarProfile, ...place,
      instanceAnchor: plan.write.find(({ day: main }) =>
        main.slug === day.slug && main.is_primary_variant && daysApart(main.date, day.date) <= 3)?.day.date ?? day.date,
    }),
    ...approval(day.slug, into, savedAt),
    updated_at: savedAt,
  }));
  if (rows.length > 0) {
    const { error } = await supabase.from('observance_occurrences').upsert(rows, { onConflict: 'id' });
    if (error) throw error;
  }

  for (let i = 0; i < plan.remove.length; i += 100) {
    const ids = plan.remove.slice(i, i + 100).map(row => row.id);
    const { error } = await supabase.from('observance_occurrences').delete().in('id', ids);
    if (error) throw error;
  }

  // Batches an earlier writer opened for these names would make the place look half written for ever.
  const hinduIds = [...definitionId].filter(([slug]) => isHinduObservance(slug)).map(([, id]) => id);
  for (let i = 0; i < hinduIds.length; i += 100) {
    const { error } = await ofThePlace(supabase.from('observance_materialisation_batches').delete(), where)
      .in('definition_id', hinduIds.slice(i, i + 100));
    if (error) throw error;
  }
  return result;
}

/**
 * Whether the place holds this year as today's rules give it, with nothing left over from an older writer. Asked before
 * working a year out again, which takes many seconds.
 */
export async function isHinduCalendarSaved(where: CalendarYear): Promise<boolean> {
  const stored = await storedHinduDays(where);
  const today = todayAt(where.place.tz, new Date());
  const coming = stored.filter(row => row.date >= today);
  if (coming.length === 0) return stored.length > 0; // the year is over there
  const generated = coming.filter(row => !isFixedByPerson(row));
  return generated.length > 0
    && generated.every(row => row.calculated_by === WRITER && row.calculation_version === hinduCalendarVersion());
}

/** The reference calendar for the daily job and the admin button. One year failing does not cost the next one. */
export async function saveReferenceHinduCalendar({ supabase, years, commit }: {
  supabase: any; years: number[]; commit: boolean;
}): Promise<{ saved: HinduSaveResult[]; failures: Array<{ slug: string; year: number; reason: string }> }> {
  const saved: HinduSaveResult[] = [];
  const failures: Array<{ slug: string; year: number; reason: string }> = [];
  for (const year of years) {
    try {
      saved.push(await saveHinduCalendar({ supabase, year, commit }));
    } catch (error) {
      const reason = (error as { message?: string } | null)?.message ?? 'unknown error';
      console.error(`[hindu-calendar] ${year} was not saved: ${reason}`);
      failures.push({ slug: 'hindu calendar', year, reason });
    }
  }
  return { saved, failures };
}
