/**
 * A family's own day in Pitru Paksha, worked out from the death tithi saved for one relative.
 *
 * Dharmasindhu, third paricheda, the single Mahalaya (read from OCR of two scans, not yet checked by a pandit:
 * proposed, not ratified; record: docs/content-reviews/pitru-paksha-family-day-2026-12-17.md):
 * - it is done on the death tithi, on the day whose afternoon holds that tithi;
 * - not on Purnima, which is outside the dark fortnight: Dvadashi, Amavasya or another such tithi instead;
 * - not on Chaturdashi (kept for deaths by weapon and the like): Dvadashi or Amavasya;
 * - when the yearly shraddha itself falls on the death tithi inside this fortnight, the Mahalaya goes to another tithi.
 * Where the book allows more than one other day, Amavasya (Sarva Pitru) is taken. The app does not ask how a person
 * died, so the cases that depend on it are shown as a note and the family can choose the day.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { nextAnnualShraddhaDate } from '@sangam/dharma-rules';
import type { LocationInput } from '@sangam/panchang-engine';
import type { KulTithiRequest } from './native-kul-tithi';

/** 0 is Bhadrapada Purnima, 1 to 14 the dark fortnight's Pratipada to Chaturdashi, 15 Sarva Pitru Amavasya. */
export const PITRU_PURNIMA_DAY = 0;
export const PITRU_SARVA_DAY = 15;
const BHADRAPADA = 6;
const AMANTA_DARK_TITHI_OFFSET = 15;
const PAGE_SIZE = 500;
const ID_BATCH_SIZE = 100;

const DARK_TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
] as const;

export type PitruPakshaReason =
  | 'same_tithi'
  | 'purnima'
  | 'chaturdashi'
  | 'amavasya'
  | 'annual_in_fortnight'
  | 'family_choice';

export type SavedDeathTithi = Pick<KulTithiRequest, 'masa' | 'paksha' | 'tithi' | 'monthSystem'>;

export type FamilyPitruPakshaDay = {
  /** YYYY-MM-DD at the family calendar location. */
  date: string;
  day: number;
  label: string;
  reason: PitruPakshaReason;
  /** The day the book gives, whatever the family chose. */
  book_day: number;
  book_label: string;
  book_reason: Exclude<PitruPakshaReason, 'family_choice'>;
  chosen_day: number | null;
  /** The afternoon has the tithi on two days in the same measure; another authority takes the other day. */
  provisional: boolean;
};

/** Pitru Paksha shraddha is a Hindu rite: shown and reminded to a Hindu profile, or one that has not said. */
export function observesPitruPaksha(tradition: string | null | undefined): boolean {
  return !tradition || tradition === 'hindu';
}

export function isPitruPakshaDayKey(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= PITRU_PURNIMA_DAY && value <= PITRU_SARVA_DAY;
}

export function pitruPakshaDayLabel(day: number): string {
  if (day === PITRU_PURNIMA_DAY) return 'Bhadrapada Purnima';
  if (day === PITRU_SARVA_DAY) return 'Sarva Pitru Amavasya';
  return `${DARK_TITHI_NAMES[day - 1] ?? 'Tithi'} of Pitru Paksha`;
}

/** A dark-fortnight month is named one month later in the purnimanta count than in the amanta count. */
function amantaMonth(saved: SavedDeathTithi): number {
  return saved.paksha === 'krishna' && saved.monthSystem === 'purnimanta' ? ((saved.masa + 10) % 12) + 1 : saved.masa;
}

export function bookPitruPakshaDay(saved: SavedDeathTithi): { day: number; reason: FamilyPitruPakshaDay['book_reason'] } {
  if (saved.tithi === 15) {
    return { day: PITRU_SARVA_DAY, reason: saved.paksha === 'shukla' ? 'purnima' : 'amavasya' };
  }
  if (saved.tithi === 14) return { day: PITRU_SARVA_DAY, reason: 'chaturdashi' };
  if (saved.paksha === 'krishna' && amantaMonth(saved) === BHADRAPADA) {
    return { day: PITRU_SARVA_DAY, reason: 'annual_in_fortnight' };
  }
  return { day: saved.tithi, reason: 'same_tithi' };
}

/** The next date of a family's Pitru Paksha day on or after `from`, or null when it cannot be worked out. */
export function resolveFamilyPitruPakshaDay(
  saved: SavedDeathTithi,
  chosenDay: number | null | undefined,
  from: string,
  location: LocationInput,
): FamilyPitruPakshaDay | null {
  const book = bookPitruPakshaDay(saved);
  const chosen = isPitruPakshaDayKey(chosenDay) ? chosenDay : null;
  const day = chosen ?? book.day;
  const found = nextAnnualShraddhaDate(
    {
      tithi: day === PITRU_PURNIMA_DAY ? 15 : AMANTA_DARK_TITHI_OFFSET + day,
      masa: BHADRAPADA,
      adhika: false,
      monthSystem: 'amanta',
    },
    from,
    location,
  );
  if (!found) return null;
  return {
    date: found.date,
    day,
    label: pitruPakshaDayLabel(day),
    reason: chosen === null ? book.reason : 'family_choice',
    book_day: book.day,
    book_label: pitruPakshaDayLabel(book.day),
    book_reason: book.reason,
    chosen_day: chosen,
    provisional: found.provisional === true,
  };
}

/**
 * The days families have chosen, by event id. A database that does not have the column yet holds no choice, so that
 * answer is an empty map; every other failure is thrown, because a failed read must not pass for "nothing chosen".
 */
export async function readPitruPakshaChoices(
  supabase: SupabaseClient,
  kulIds: string[],
): Promise<Map<string, number>> {
  const choices = new Map<string, number>();
  for (let start = 0; start < kulIds.length; start += ID_BATCH_SIZE) {
    const batch = kulIds.slice(start, start + ID_BATCH_SIZE);
    let lastId: string | null = null;
    for (;;) {
      let query = supabase.from('kul_events').select('id, pitru_paksha_day')
        .in('kul_id', batch).not('pitru_paksha_day', 'is', null)
        .order('id', { ascending: true }).limit(PAGE_SIZE);
      if (lastId) query = query.gt('id', lastId);
      const { data, error } = await query;
      if (error) {
        if (error.code === '42703') return new Map();
        throw new Error(`Pitru Paksha day choices could not be read (${error.code ?? 'unknown'})`);
      }
      const page = (data ?? []) as Array<{ id: string; pitru_paksha_day: number }>;
      for (const row of page) choices.set(row.id, row.pitru_paksha_day);
      if (page.length < PAGE_SIZE) break;
      lastId = page[page.length - 1].id;
    }
  }
  return choices;
}
