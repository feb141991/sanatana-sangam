/**
 * The Jain and Buddhist days, against the list the founder approved on 27 December 2026.
 *
 * Origin: the Buddhist days were worked out from the Hindu month, so Losar 2027 came out a month late (9 March, not
 * 7 February) and Ullambana 2028 a month early. Paryushana had no date at all, and Samvatsari 2027 was a day late.
 */
import { describe, expect, it } from 'vitest';
import { calculateObservancesForYear } from '../engine';
import { CANONICAL_RULES } from '../rules';

const JAIN_OR_BUDDHIST = new Set(CANONICAL_RULES.filter(rule => ['jain', 'buddhist'].includes(rule.tradition)).map(rule => rule.slug));

const APPROVED: Record<number, string[]> = {
  2027: [
    '2027-02-07 losar-tibetan-new-year', '2027-02-15 parinirvana-day', '2027-02-21 magha-puja', '2027-04-19 mahavir-jayanti',
    '2027-05-09 akshaya-tritiya-jain', '2027-05-20 vesak-buddha-purnima', '2027-07-18 asalha-puja',
    '2027-07-19 vassa-begins-rains-retreat', '2027-08-16 ullambana-ancestor-day', '2027-08-28 paryushana-parva-begins',
    '2027-08-29 paryushana-day-2', '2027-08-30 paryushana-day-3', '2027-08-31 paryushana-day-4', '2027-09-01 paryushana-day-5',
    '2027-09-02 paryushana-day-6', '2027-09-03 paryushana-day-7', '2027-09-04 samvatsari-paryushana-ends',
    '2027-09-05 das-lakshana-dharma-begins', '2027-10-15 pavarana-end-of-vassa', '2027-10-29 jain-diwali-nirvana-ladnun',
    '2027-10-30 jain-new-year-pratipada', '2027-11-13 sangha-day-loy-krathong', '2027-11-14 kartik-purnima-jain', '2027-12-08 bodhi-day',
  ],
  // The Jain New Year is the founder's own Govardhan Puja of 2028, 18 October.
  2028: [
    '2028-02-10 magha-puja', '2028-02-15 parinirvana-day', '2028-02-26 losar-tibetan-new-year', '2028-04-07 mahavir-jayanti',
    '2028-04-27 akshaya-tritiya-jain', '2028-05-08 vesak-buddha-purnima', '2028-07-06 asalha-puja',
    '2028-07-07 vassa-begins-rains-retreat', '2028-08-17 paryushana-parva-begins', '2028-08-18 paryushana-day-2',
    '2028-08-19 paryushana-day-3', '2028-08-20 paryushana-day-4', '2028-08-21 paryushana-day-5', '2028-08-22 paryushana-day-6',
    '2028-08-23 paryushana-day-7', '2028-08-24 das-lakshana-dharma-begins', '2028-08-24 samvatsari-paryushana-ends',
    '2028-09-03 ullambana-ancestor-day', '2028-10-03 pavarana-end-of-vassa', '2028-10-17 jain-diwali-nirvana-ladnun',
    '2028-10-18 jain-new-year-pratipada', '2028-11-01 sangha-day-loy-krathong', '2028-11-02 kartik-purnima-jain', '2028-12-08 bodhi-day',
  ],
  // The Thai calendar is loaded to 2029, so its days are missing here, and not guessed.
  2030: [
    '2030-02-15 parinirvana-day', '2030-03-05 losar-tibetan-new-year', '2030-04-16 mahavir-jayanti', '2030-05-05 akshaya-tritiya-jain',
    '2030-08-13 ullambana-ancestor-day', '2030-08-26 paryushana-parva-begins', '2030-08-27 paryushana-day-2',
    '2030-08-28 paryushana-day-3', '2030-08-29 paryushana-day-4', '2030-08-30 paryushana-day-5', '2030-08-31 paryushana-day-6',
    '2030-09-01 paryushana-day-7', '2030-09-02 das-lakshana-dharma-begins', '2030-09-02 samvatsari-paryushana-ends',
    '2030-10-26 jain-diwali-nirvana-ladnun', '2030-10-27 jain-new-year-pratipada', '2030-11-10 kartik-purnima-jain', '2030-12-08 bodhi-day',
  ],
};

describe('the Jain and Buddhist days', () => {
  it.each(Object.keys(APPROVED).map(Number))('of %i are the approved ones, each once, and no others', year => {
    const days = calculateObservancesForYear(year).filter(day => JAIN_OR_BUDDHIST.has(day.slug)).map(day => `${day.date} ${day.slug}`);
    expect(days.sort()).toEqual(APPROVED[year]);
  });

  it('that follow another calendar have one published date a year, with no year left out', () => {
    const rules = CANONICAL_RULES.filter(rule => rule.rule_family === 'published_dates');
    expect(rules.map(rule => [rule.slug, rule.published_dates!.dates.length]).sort()).toEqual([
      ['asalha-puja', 3], ['losar-tibetan-new-year', 20], ['magha-puja', 3], ['pavarana-end-of-vassa', 3],
      ['sangha-day-loy-krathong', 3], ['ullambana-ancestor-day', 20], ['vassa-begins-rains-retreat', 3], ['vesak-buddha-purnima', 3],
    ]);
    for (const { slug, published_dates: published } of rules) {
      expect(published!.dates.map(date => Number(date.slice(0, 4))), slug).toEqual(published!.dates.map((_, i) => 2027 + i));
      expect(published!.dates.every(date => new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date), slug).toBe(true);
    }
  });

  it('of the Rains Retreat begin the day after Asalha Puja', () => {
    const dates = (slug: string) => CANONICAL_RULES.find(rule => rule.slug === slug)!.published_dates!.dates;
    expect(dates('vassa-begins-rains-retreat').map(date => Date.parse(date) - 86_400_000)).toEqual(dates('asalha-puja').map(date => Date.parse(date)));
  });
});
