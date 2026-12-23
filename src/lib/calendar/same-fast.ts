/**
 * Is a repeating fast already listed on this date under its own name?
 *
 * The date writer lists the plain entry for a repeating fast (Ekadashi, Purnima, Pradosh, Sankashti ...) beside
 * the named days. Until 2026-12-22 it dropped the plain entry whenever ANY named day shared the date, so Purnima
 * disappeared for Buddha Purnima (another faith) and for days that were not themselves shown, Pradosh for a
 * shraddha, Sankashti for a Sankranti, and a solar eclipse for Shani Jayanti.
 *
 * A fast stands down only for a named day that IS that fast. A shared date or tithi is not enough: Karva Chauth
 * (the Karaka vrat, Narada Purana) does not replace Sankashti, and no named Purnima or Amavasya replaces the
 * monthly fast. Add a pair here only when a text makes the two one observance.
 */
export interface ListedDay {
  slug: string;
  date: string;
  recurring?: boolean;
  variant_key?: string | null;
  ruleKey?: string;
}

/** Ganesh Jayanti (Magha) and Ganesh Chaturthi (Bhadrapada) are those months' Vinayaka Chaturthi. */
const NAMED_VINAYAKA = new Set(['ganesh-chaturthi', 'ganesh-jayanti']);

const isNamedEkadashi = (day: ListedDay) => day.slug.endsWith('-ekadashi'); // never matches '-mahadvadashi'

const variantOf = (day: ListedDay) => day.variant_key ?? day.ruleKey?.split('::')[1] ?? '';

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/** A Vaishnava keeps this entry's date: it is the Vaishnava reading, or that Ekadashi has no separate one. */
function keptByVaishnavas(entry: ListedDay, all: readonly ListedDay[]): boolean {
  if (variantOf(entry).startsWith('vaishnava')) return true;
  return !all.some(other =>
    other.slug === entry.slug && variantOf(other).startsWith('vaishnava') && daysApart(other.date, entry.date) <= 3);
}

export function isSameFastAlreadyListed(fast: ListedDay, all: readonly ListedDay[]): boolean {
  const named = all.filter(day => !day.recurring && day.date === fast.date);

  if (fast.slug === 'ekadashi') return named.some(isNamedEkadashi);
  if (fast.slug === 'vinayaka-chaturthi') return named.some(day => NAMED_VINAYAKA.has(day.slug));
  // A Mahadvadashi is the Vaishnava fast of its day (Hari Bhakti Vilasa). Where that day already carries the
  // Ekadashi a Vaishnava keeps, the two are one fast and it is listed once, under the Ekadashi.
  if (fast.slug.endsWith('-mahadvadashi')) {
    return named.some(day => isNamedEkadashi(day) && keptByVaishnavas(day, all));
  }
  return false;
}
