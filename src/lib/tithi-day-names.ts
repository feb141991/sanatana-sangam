import { getTithiReminder, type SpiritualPulse, type TithiReminder } from './panchang';

/*
 * Which day is Pradosh, Ekadashi, Purnima, Amavasya or Shivaratri is the calendar's answer
 * (observance_occurrences). The tithi at one hour of the day does not decide it: each has its own
 * day rule, the evening for Pradosh, the night for Shivaratri.
 *
 * 22 December 2026: Home said "Pradosh Today" because Trayodashi still ran at noon, while the
 * calendar had Pradosh on the 21st.
 *
 * Sikh, Buddhist and Jain days of this kind have no calendar rows yet, so their own names still
 * come from the tithi. Everyone else, including a profile with no tradition, is told such a day
 * only when the calendar holds it.
 */
const TRADITIONS_WITHOUT_CALENDAR_DATES = new Set(['sikh', 'buddhist', 'jain']);

function namesDaysFromTithi(tradition: string | null | undefined): boolean {
  return TRADITIONS_WITHOUT_CALENDAR_DATES.has((tradition ?? '').toLowerCase());
}

/** The day Home may name when the calendar has nothing for today. */
export function unscheduledHomePulse(
  pulses: SpiritualPulse[],
  tradition: string | null | undefined,
): SpiritualPulse | null {
  if (namesDaysFromTithi(tradition)) return pulses[0] ?? null;
  // Sangrand is a fixed civil date, not a tithi.
  return pulses.find((pulse) => pulse.translationKey === 'pulseSangrand') ?? null;
}

/** The special-day line a reminder may add from the tithi alone, or null. */
export function unscheduledTithiReminder(
  tithiIndex: number,
  tradition: string | null | undefined,
): TithiReminder | null {
  // Only the full moon has words written for these traditions; the other lines are Hindu ones
  // ("Worship Ganesha today"), which they were being sent.
  if (!namesDaysFromTithi(tradition) || tithiIndex !== 15) return null;
  return getTithiReminder(tithiIndex, (tradition as string).toLowerCase());
}
