import { describe, expect, it } from 'vitest';
import { bookDays } from '@sangam/dharma-rules';
import { CANONICAL_RULES } from '../rules';
import { UJJAIN_REFERENCE } from '../external-curation';

// Ujjain dates worked out separately from the engine while reading the books (the plan's date tables). They are
// readings of the texts, not checked against a printed panchang or by a pandit.
const ujjain = {
  lat: UJJAIN_REFERENCE.computed_latitude,
  lon: UJJAIN_REFERENCE.computed_longitude,
  tz: UJJAIN_REFERENCE.computed_timezone,
};

function days(slug: string, year: number): string[] {
  const rule = CANONICAL_RULES.find((candidate) => candidate.slug === slug && !candidate.variant_key && !candidate.sampradaya);
  expect(rule?.book_rule, `${slug} has no book rule`).toBeDefined();
  return bookDays(rule!.book_rule!, year, ujjain).map((day) => day.date.slice(5));
}

const IN_2027: Record<string, string[]> = {
  'guru-purnima': ['07-18'],
  'nag-panchami': ['08-06'],
  'vat-savitri-purnima': ['06-18'],
  'jagannath-rath-yatra': ['07-05'],
  'matsya-jayanti': ['04-09'],
  'damanotsava': ['04-18'],
  'ananga-trayodashi': ['04-18'],
  'parashurama-jayanti': ['05-08'],
  'kurma-jayanti': ['05-19'],
  'ganga-dashahara': ['06-13'],
  'rambha-tritiya': ['06-07'],
  'vishnu-pavitraropana': ['08-13'],
  'shiva-pavitraropana': ['08-15'],
  'upakarma-rigveda': ['08-16'],
  'kalki-jayanti': ['08-07'],
  'varaha-jayanti': ['09-03'],
  'rishi-panchami': ['09-04'],
  'surya-shashthi': ['09-06'],
  'shravana-dvadashi': ['09-12'],
  'vamana-jayanti': ['09-12'],
  'pratipada-shraddha': ['09-16'],
  'trayodashi-shraddha': ['09-28'],
  'chaturdashi-shraddha': ['09-28'],
  'dauhitra-shraddha': ['09-30'],
  'lalita-panchami': ['10-04'],
  'saraswati-avahan': ['10-06'],
  'saraswati-puja': ['10-07'],
  'saraswati-balidan': ['10-08'],
  'saraswati-visarjan': ['10-09'],
  'patrika-puja': ['10-06'],
  'buddha-avatar-jayanti': ['10-09'],
  'sharad-purnima': ['10-14'],
  'govatsa-dvadashi': ['10-26'],
  'amla-navami': ['11-07'],
  'vaikuntha-chaturdashi': ['11-13'],
  'bhishma-panchaka': ['11-10'],
  'chaturmasya-ends': ['11-14'],
  'kalashtami': ['11-20'],
  'champa-shashthi': ['12-04'],
  'datta-jayanti': ['12-13'],
  'ashtaka-shraddha': ['01-29'],
  'ganesh-jayanti': ['02-10'],
  'ratha-saptami': ['02-13'],
  'bhishmashtami': ['02-14'],
  'mesha-sankranti': ['04-14'],
  'karka-sankranti': ['07-17'],
  'tula-sankranti': ['10-18'],
  'meena-sankranti': ['03-15'],
  'surya-grahan': ['08-02'],
  'unmilani-mahadvadashi': ['03-04'],
  'trisprisha-mahadvadashi': ['01-19'],
  'pakshavardhini-mahadvadashi': ['06-15'],
  'jaya-mahadvadashi': ['02-18'],
  'vijaya-mahadvadashi': ['09-12'],
};

describe('occasions dated from the books', () => {
  it('gives the 2027 Ujjain day of each rule', () => {
    const got = Object.fromEntries(Object.keys(IN_2027).map((slug) => [slug, days(slug, 2027)]));
    expect(got).toEqual(IN_2027);
  }, 300_000);

  it('handles the special cases', () => {
    // 2030: no sunrise holds three muhurtas of Ashadha Purnima; it reaches the third, so that day is kept.
    expect(days('guru-purnima', 2030)).toEqual(['07-15']);
    // 2028 has no Pushya on Ashadha Shukla Dvitiya, 2030 has it on two days (the earlier is kept).
    expect(days('jagannath-rath-yatra', 2028)).toEqual(['06-24']);
    expect(days('jagannath-rath-yatra', 2030)).toEqual(['07-02']);
    // Kapila Shashthi needs Tuesday, Rohini and Vyatipata together: once in ten years.
    expect(days('kapila-shashthi', 2034)).toEqual(['10-03']);
    expect(days('kapila-shashthi', 2028)).toEqual([]);
    // Surya Shashthi and Shravana Dvadashi have years with no day at all.
    expect(days('surya-shashthi', 2028)).toEqual([]);
    expect(days('shravana-dvadashi', 2028)).toEqual([]);
    // Yajurveda Upakarma is ruled out in 2027 (a Sankranti falls between the midnights around it).
    expect(days('upakarma-yajurveda', 2027)).toEqual([]);
  }, 300_000);
});
