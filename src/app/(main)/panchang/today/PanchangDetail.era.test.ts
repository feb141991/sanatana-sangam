import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PanchangDetail from './PanchangDetail';

vi.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('@/contexts/ZenithSensoryContext', () => ({ useZenithSensory: () => ({ playHaptic: () => undefined }) }));

/** The text of the era row on "Panchang today" for a tradition, or null when the page shows no such row. */
function eraRow(tradition: string, now: string): string | null {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(now));
  const html = renderToStaticMarkup(
    createElement(PanchangDetail, {
      lat: 23.1765, lon: 75.7885, city: 'Ujjain', tradition, timezone: 'Asia/Kolkata', isReference: true,
    }),
  );
  const text = html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '\n').split('\n').filter(Boolean);
  const label = text.indexOf('Vedic Era Reference');
  // A year of 0 must hide the row, not print a bare "0" where it was.
  expect(text).not.toContain('0');
  return label === -1 ? null : text[label + 1];
}

afterEach(() => vi.useRealTimers());

describe('the year on "Panchang today"', () => {
  it('shows the year that is still running on 5 January 2027', () => {
    expect(eraRow('sikh', '2027-01-05T12:00:00+05:30')).toBe('558 Nanakshahi');
    expect(eraRow('jain', '2027-01-05T12:00:00+05:30')).toBe('2553 V.N.S.');
  });

  it('turns the Vikram Samvat on Chaitra Shukla Pratipada, 7 April in 2027', () => {
    expect(eraRow('hindu', '2027-04-06T12:00:00+05:30')).toBe('2083 Vikram Samvat');
    expect(eraRow('hindu', '2027-04-07T12:00:00+05:30')).toBe('2084 Vikram Samvat');
  });

  it('shows no era row where no year is settled', () => {
    expect(eraRow('buddhist', '2027-01-05T12:00:00+05:30')).toBeNull();
    expect(eraRow('sikh', '2028-03-20T12:00:00+05:30')).toBeNull();
  });
});
