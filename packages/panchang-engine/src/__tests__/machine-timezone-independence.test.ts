import { afterEach, describe, expect, it } from 'vitest';
import { calculatePanchang, getPanchangTimes, getTodayPanchang, getTodaySpiritualPulses } from '../index.js';
import { clearSunriseCacheForTests, getSunriseForDateStr } from '../core/day-boundary.js';

/**
 * A place's sunrise, sunset and day windows must not depend on the timezone of
 * the machine running the engine (a phone in Los Angeles looking at Ujjain, a
 * UTC server computing Auckland). Before 2026-12-07 the engine took the calendar
 * day from the machine's clock, so a machine behind the place computed the
 * previous day's sunrise and, in the app's older copy, the previous weekday's
 * Rahu Kaal (Ujjain, Monday 7 Dec 2026, from Los Angeles: 4:20-5:40 PM instead
 * of 8:15-9:36 AM).
 */
const MACHINE_ZONES = [
  'UTC',
  'Asia/Kolkata',
  'Pacific/Auckland',
  'America/Los_Angeles',
  'Pacific/Kiritimati', // UTC+14, the furthest ahead
  'Pacific/Pago_Pago', // UTC-11
];

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

function onEachMachineZone<T>(compute: () => T): Map<string, T> {
  const results = new Map<string, T>();
  const offsets = new Set<number>();
  for (const zone of MACHINE_ZONES) {
    process.env.TZ = zone;
    // getSunriseForDateStr caches by date and place; without this every zone would get the first answer.
    clearSunriseCacheForTests();
    offsets.add(new Date(Date.UTC(2026, 11, 1)).getTimezoneOffset());
    results.set(zone, compute());
  }
  // If the runtime ignored the zone change, every result would trivially agree.
  expect(offsets.size).toBe(MACHINE_ZONES.length);
  return results;
}

function expectSameEverywhere<T>(results: Map<string, T>): T {
  const [first, ...rest] = [...results.values()];
  for (const [zone, value] of results) expect([zone, value]).toEqual([zone, first]);
  void rest;
  return first;
}

/** Local noon at the place, as the app's Solar Day screen anchors a day. */
function localNoon(civilDate: string, timeZone: string): Date {
  const [y, m, d] = civilDate.split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, 12));
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(guess)
      .map((p) => [p.type, p.value]),
  );
  const asIfUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess.getTime() - (asIfUtc - guess.getTime()));
}

const UJJAIN = { lat: 23.18, lon: 75.78, tz: 'Asia/Kolkata' };
const AUCKLAND = { lat: -36.85, lon: 174.76, tz: 'Pacific/Auckland' };

function dayWindows(place: typeof UJJAIN, civilDate: string) {
  const p = calculatePanchang(localNoon(civilDate, place.tz), place.lat, place.lon, place.tz);
  return {
    sunrise: p.sunrise,
    sunset: p.sunset,
    brahmaMuhurta: p.brahmaMuhurta,
    rahuKaal: p.rahuKaal,
    abhijitMuhurat: p.abhijitMuhurat,
    vara: p.vara,
  };
}

describe('the day at a place does not depend on the machine running the engine', () => {
  it('Auckland, 26 Nov 2026: the same sunrise, sunset and windows on every machine', () => {
    const day = expectSameEverywhere(onEachMachineZone(() => dayWindows(AUCKLAND, '2026-11-26')));
    // The 26th's sunset; the 25th's (what a machine behind Auckland used to get) is a minute earlier.
    expect(day.sunset).toBe('08:19 PM');
    expect(day.sunrise).toBe('05:57 AM');
  });

  it('Ujjain, Monday 7 Dec 2026: Monday\'s Rahu Kaal in the morning on every machine', () => {
    const day = expectSameEverywhere(onEachMachineZone(() => dayWindows(UJJAIN, '2026-12-07')));
    expect(day.rahuKaal.startsWith('08:')).toBe(true);
    expect(day.sunrise).toBe('06:55 AM');
  });

  it('the festival calculator gets the same sunrise for a date on every machine', () => {
    for (const place of [UJJAIN, AUCKLAND]) {
      const sunrise = expectSameEverywhere(
        onEachMachineZone(() => getSunriseForDateStr('2026-11-26', place).sunrise.toISOString()),
      );
      // The sunrise belongs to the 26th at the place.
      expect(new Intl.DateTimeFormat('en-CA', { timeZone: place.tz }).format(new Date(sunrise))).toBe('2026-11-26');
    }
  });

  it('today\'s weekday at a place is the same on every machine, even far ahead of UTC', () => {
    // 2026-11-25 20:00 UTC is Thursday 26 Nov in Auckland.
    const instant = new Date(Date.UTC(2026, 10, 25, 20));
    const weekday = expectSameEverywhere(onEachMachineZone(() => getTodayPanchang(instant, AUCKLAND.tz).weekday));
    expect(weekday).toBe('Thursday');
  });

  it('getPanchangTimes with the place\'s timezone: the same windows on every machine', () => {
    // 22:30 UTC on Sunday 6 Dec is 04:00 IST on Monday 7 Dec: the hour a morning reminder runs.
    const instant = new Date(Date.UTC(2026, 11, 6, 22, 30));
    const times = expectSameEverywhere(onEachMachineZone(() => {
      const t = getPanchangTimes(instant, UJJAIN.lat, UJJAIN.lon, UJJAIN.tz);
      return { brahma: t.brahmaMuhurtaStart.toISOString(), rahu: t.rahuKaalStart.toISOString() };
    }));
    // Monday's Rahu Kaal (the 2nd eighth of daylight) starts after 08:00 IST, i.e. after 02:30 UTC on the 7th.
    expect(times.rahu > '2026-12-07T02:30').toBe(true);
    expect(times.rahu < '2026-12-07T04:30').toBe(true);
    // Monday's Brahma Muhurta, before sunrise on the 7th in Ujjain (05:19 IST, 23:49 UTC on the 6th).
    expect(new Intl.DateTimeFormat('en-CA', { timeZone: UJJAIN.tz }).format(new Date(times.brahma))).toBe('2026-12-07');
  });

  it('Sangrand falls on the place\'s date on every machine', () => {
    // The engine's NANAKSHAHI_MONTHS puts Poh's Sangrand on 14 Dec. 20:00 UTC on 13 Dec is already the 14th in Auckland.
    const instant = new Date(Date.UTC(2026, 11, 13, 20));
    const labels = expectSameEverywhere(onEachMachineZone(() =>
      getTodaySpiritualPulses(1, 'sikh', instant, AUCKLAND.tz).map((p) => p.label).filter((l) => l.startsWith('Sangrand')),
    ));
    expect(labels.length).toBe(1);
  });
});

