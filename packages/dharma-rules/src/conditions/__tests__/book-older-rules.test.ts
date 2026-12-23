import { describe, expect, it } from 'vitest';
import rulesJson from '../../festivals/rules.json';
import { bookDays } from '../book-days.js';
import type { Place, Tithi } from '../book-days.js';
import { OLDER_RULES } from '../book-older-rules.js';

// The older rules are tested on a plain place (sunrise 06:00, sunset 18:00, a 48-minute muhurta, a 24-minute ghati)
// so that each branch of each rule is pinned by hand-made tithis, not by whatever the sky happens to give.
// Readings of Dharmasindhu (docs/content-reviews/book-older-rules-2026-12.md); not checked by a pandit.

const H = 3_600_000;
const at = (date: string, hour: number) => Date.parse(`${date}T00:00:00Z`) + hour * H;
const civil = (instant: number) => new Date(instant).toISOString().slice(0, 10);
const addDay = (date: string, k: number) => civil(at(date, 0) + k * 24 * H);

function place(extra: Tithi[] = []): Place {
  const sunrise = (d: string) => at(d, 6);
  const sunset = (d: string) => at(d, 18);
  const days = (t: Tithi) => {
    const base = civil(t.start);
    const out: string[] = [];
    for (let k = -2; k <= 3; k += 1) {
      const d = addDay(base, k);
      if (t.start < sunrise(addDay(d, 1)) && t.end > sunrise(d)) out.push(d);
    }
    return out;
  };
  return {
    year: 2027,
    tithis: extra,
    location: { lat: 0, lon: 0, tz: 'UTC' },
    sunrise,
    sunset,
    muhurta: () => 0.8 * H,
    ghati: () => 0.4 * H,
    day: (d, from, to) => [sunrise(d) + from * 12 * H, sunrise(d) + to * 12 * H],
    night: (d, from, to) => [sunset(d) + from * 12 * H, sunset(d) + to * 12 * H],
    civil,
    days,
    atSunrise: t => days(t).filter(d => t.start <= sunrise(d) && sunrise(d) < t.end),
  };
}

const tithi = (n: number, from: [string, number], to: [string, number]): Tithi => ({
  n,
  start: at(from[0], from[1]),
  end: at(to[0], to[1]),
  month: 'Test',
  adhika: false,
});
const run = (id: keyof typeof OLDER_RULES, t: Tithi, p: Place = place()) => OLDER_RULES[id]!(t, p, { id: id as never })!;

describe('Gudi Padwa and Ugadi: Pratipada at sunrise, both or neither the first', () => {
  it('takes the day whose sunrise has it', () => {
    expect(run('sunrise_first', tithi(1, ['2027-03-10', 20], ['2027-03-11', 20])).date).toBe('2027-03-11');
  });
  it('takes the first of two sunrises', () => {
    expect(run('sunrise_first', tithi(1, ['2027-03-10', 5], ['2027-03-11', 7])).date).toBe('2027-03-10');
  });
  it('takes the first day when no sunrise has it, not the day after', () => {
    expect(run('sunrise_first', tithi(1, ['2027-03-10', 8], ['2027-03-11', 5])).date).toBe('2027-03-10');
  });
});

describe('Narasimha Jayanti: Chaturdashi at sunset, both or neither the later', () => {
  it('takes the day with Chaturdashi at sunset', () => {
    expect(run('sunset_second', tithi(14, ['2027-05-10', 17], ['2027-05-10', 23])).date).toBe('2027-05-10');
  });
  it('takes the later of two sunsets', () => {
    expect(run('sunset_second', tithi(14, ['2027-05-10', 17], ['2027-05-11', 19])).date).toBe('2027-05-11');
  });
  it('takes the later day when neither sunset has it', () => {
    expect(run('sunset_second', tithi(14, ['2027-05-10', 19], ['2027-05-11', 17])).date).toBe('2027-05-11');
  });
});

describe('Anant Chaturdashi: three muhurtas after sunrise, else two, else the day before', () => {
  const ends = (hoursAfterSunrise: number) => tithi(14, ['2027-09-10', 20], ['2027-09-11', 6 + hoursAfterSunrise]);
  it('three muhurtas (2.4 hours) after sunrise', () => {
    expect(run('anant_chaturdashi', ends(2.4)).date).toBe('2027-09-11');
  });
  it('two muhurtas (1.6 hours) is the second choice', () => {
    const day = run('anant_chaturdashi', ends(1.7));
    expect(day.date).toBe('2027-09-11');
    expect(day.note).toContain('two muhurtas');
  });
  it('under two muhurtas goes to the day before', () => {
    expect(run('anant_chaturdashi', ends(1)).date).toBe('2027-09-10');
  });
  it('at both sunrises takes the first', () => {
    expect(run('anant_chaturdashi', tithi(14, ['2027-09-10', 5], ['2027-09-11', 8])).date).toBe('2027-09-10');
  });
  it('is provisional when no sunrise has it', () => {
    const day = run('anant_chaturdashi', tithi(14, ['2027-09-10', 8], ['2027-09-10', 20]));
    expect(day.date).toBe('2027-09-10');
    expect(day.provisional).toBe(true);
  });
});

describe('Durga Ashtami: Navami-joined Ashtami at sunrise, with the Saptami exceptions', () => {
  const navami = (from: [string, number], to: [string, number]) => tithi(9, from, to);
  it('takes the Ashtami at sunrise with Navami following', () => {
    const t = tithi(8, ['2027-10-10', 20], ['2027-10-11', 14]);
    expect(run('durga_ashtami', t, place([navami(['2027-10-11', 14], ['2027-10-12', 14])])).date).toBe('2027-10-11');
  });
  it('takes the Saptami-joined earlier day when Navami is lost', () => {
    const t = tithi(8, ['2027-10-10', 20], ['2027-10-11', 14]);
    // Navami begins and ends between two sunrises: no sunrise has it.
    expect(run('durga_ashtami', t, place([navami(['2027-10-11', 14], ['2027-10-12', 4])])).date).toBe('2027-10-10');
  });
  it('takes the earlier day when the later has under a ghati of Ashtami at sunrise', () => {
    const t = tithi(8, ['2027-10-10', 20], ['2027-10-11', 6.2]);
    expect(run('durga_ashtami', t, place([navami(['2027-10-11', 6.2], ['2027-10-12', 14])])).date).toBe('2027-10-10');
  });
  it('takes the day it falls in when no sunrise has it', () => {
    expect(run('durga_ashtami', tithi(8, ['2027-10-10', 8], ['2027-10-10', 22])).date).toBe('2027-10-10');
  });
  it('takes the first of two sunrises when the second holds only a short part, provisionally', () => {
    const day = run('durga_ashtami', tithi(8, ['2027-10-10', 5], ['2027-10-11', 8]));
    expect(day).toMatchObject({ date: '2027-10-10', provisional: true });
  });
  it('takes the second of two sunrises when it holds over three muhurtas, provisionally', () => {
    const day = run('durga_ashtami', tithi(8, ['2027-10-10', 5], ['2027-10-11', 10]));
    expect(day).toMatchObject({ date: '2027-10-11', provisional: true });
  });
});

describe('Karva Chauth: Chaturthi at moonrise, both the earlier, neither the later', () => {
  const london = { lat: 51.5074, lon: -0.1278, tz: 'Europe/London' };
  const ujjain = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
  const karva = { id: 'moonrise_tithi' as const, month: 'Ashwin', tithis: [19] };

  it('gives one date a year in London, including 2026 and 2035 where the older rule gave none', () => {
    for (const year of [2026, 2027, 2033, 2034, 2035]) {
      expect(bookDays(karva, year, london), `London ${year}`).toHaveLength(1);
    }
  });
  it('takes the earlier day when Chaturthi holds at both moonrises (London 2029) and the later when at neither (London 2026, New York 2033)', () => {
    const newYork = { lat: 40.7128, lon: -74.006, tz: 'America/New_York' };
    const both = bookDays(karva, 2029, london)[0];
    expect(both.date).toBe('2029-10-25');
    expect(both.note).toContain('both moonrises');
    for (const [place, year, date] of [[london, 2026, '2026-10-29'], [newYork, 2033, '2033-10-11']] as const) {
      const day = bookDays(karva, year, place)[0];
      expect(day.date, `${place.tz} ${year}`).toBe(date);
      expect(day.note).toContain('neither moonrise');
    }
  });
  it('gives one date a year at Ujjain', () => {
    for (const year of [2026, 2027, 2028, 2029, 2030]) {
      expect(bookDays(karva, year, ujjain), `Ujjain ${year}`).toHaveLength(1);
    }
  });
});

describe('Raksha Bandhan: Bhadra-free Purnima over three muhurtas at sunrise, else the day before', () => {
  const ujjain = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
  const london = { lat: 51.5074, lon: -0.1278, tz: 'Europe/London' };
  const raksha = { id: 'raksha_bandhan' as const, month: 'Shravana', tithis: [15] };
  // The dates the engine's earlier rule (approved 2026-11-26 from the same text) gave at Ujjain: the book rule must not move them.
  const UJJAIN: Record<number, string> = {
    2026: '2026-08-28', 2027: '2027-08-17', 2028: '2028-08-05', 2029: '2029-08-23', 2030: '2030-08-13', 2031: '2031-08-02',
    2032: '2032-08-20', 2033: '2033-08-10', 2034: '2034-08-29', 2035: '2035-08-18', 2036: '2036-08-06',
  };
  it('keeps the Ujjain dates of 2026 to 2036', () => {
    for (const [year, date] of Object.entries(UJJAIN)) {
      expect(bookDays(raksha, Number(year), ujjain).map(day => day.date), `Ujjain ${year}`).toEqual([date]);
    }
  });
  it('counts a muhurta as a fifteenth of the daytime: London 2027 has 160 minutes after sunrise, under three long summer muhurtas, so the day before', () => {
    expect(bookDays(raksha, 2027, london).map(day => day.date)).toEqual(['2027-08-16']);
  });
});

describe('the older rules over a whole year', () => {
  const ujjain = { lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' };
  const rules = {
    gudiPadwa: { id: 'sunrise_first' as const, month: 'Chaitra', tithis: [1] },
    narasimha: { id: 'sunset_second' as const, month: 'Vaishakha', tithis: [14] },
    rakshaBandhan: { id: 'raksha_bandhan' as const, month: 'Shravana', tithis: [15] },
    hartalika: { id: 'later_sunrise' as const, month: 'Bhadrapada', tithis: [3] },
    anant: { id: 'anant_chaturdashi' as const, month: 'Bhadrapada', tithis: [14] },
    durgaAshtami: { id: 'durga_ashtami' as const, month: 'Ashwin', tithis: [8] },
  };
  it('gives exactly one date a year for each, in the month it belongs to', () => {
    for (const year of [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036]) {
      for (const [name, rule] of Object.entries(rules)) {
        expect(bookDays(rule, year, ujjain), `${name} ${year}`).toHaveLength(1);
      }
    }
  });
  it('puts Gudi Padwa 2026 on 19 March, the day Pratipada falls in, not 20 March', () => {
    expect(bookDays(rules.gudiPadwa, 2026, ujjain)[0].date).toBe('2026-03-19');
  });
});

describe('rules.json hands these observances to the book rules', () => {
  const expected: Record<string, string> = {
    'gudi-padwa': 'sunrise_first',
    ugadi: 'sunrise_first',
    'narasimha-jayanti': 'sunset_second',
    'raksha-bandhan': 'raksha_bandhan',
    'hartalika-teej': 'later_sunrise',
    'anant-chaturdashi-ganesh-visarjan': 'anant_chaturdashi',
    'karva-chauth': 'moonrise_tithi',
    'durga-ashtami': 'durga_ashtami',
  };
  const entries = new Map<string, { book_rule?: { id: string } }>();
  for (const rule of rulesJson as Array<{ slug: string; book_rule?: { id: string }; sub_observances?: Array<{ slug: string; book_rule?: { id: string } }> }>) {
    entries.set(rule.slug, rule);
    for (const sub of rule.sub_observances ?? []) entries.set(sub.slug, sub);
  }
  it.each(Object.entries(expected))('%s uses %s', (slug, id) => {
    expect(entries.get(slug)?.book_rule?.id).toBe(id);
  });
});
