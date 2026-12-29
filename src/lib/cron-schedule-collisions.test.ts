import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Origin: 2026-11-12. The database stalled at about 06:03 UTC, three minutes after `observance-schedule`
 * and `shloka-reminder` both fired at `0 6 * * *`; `sync-live-darshans` + `tithi-reminder` (0 5) and
 * `check-live-darshans` + `festival-reminder` (30 5) shared a slot the same way. Two jobs starting in the
 * same second on a small instance add their load together exactly when it is least able to carry it.
 * Whether that collision caused the stall is not established; keeping jobs apart costs nothing.
 *
 * Reminder delivery times are product decisions, so they are pinned here: changing one is a visible edit.
 */
type Cron = { path: string; schedule: string };
const crons: Cron[] = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '..', '..', 'vercel.json'), 'utf8'),
).crons;
const route = (cron: Cron) => cron.path.split('?')[0].replace('/api/cron/', '');

// Times at which a person is notified. Do not move these to fix a collision; move the other job.
// The festival and vrat jobs run hourly and send in each member's own morning (member-observances.ts, 2026-12-27).
const REMINDER_SCHEDULES: Record<string, string> = {
  'tithi-reminder': '0 5 * * *',
  'festival-reminder': '30 * * * *',
  'shloka-reminder': '0 6 * * *',
  'nitya-reminder': '0 4 * * *',
  'nitya-reminder-madhyahn': '30 6 * * *',
  'nitya-reminder-sandhya': '0 13 * * *',
  'brahma-muhurta': '45 3 * * *',
  'sattvic-reminder': '0 11 * * *',
  'guided-plan-reminder': '0 7 * * *',
  'mood-reminder-evening': '30 14 * * *',
  'pitru-paksha-reminder': '10 3 * * *',
  'vrat-reminder': '20 * * * *',
  'japa-reminder': '0 16 * * *',
  'kul-family-remembrance': '0 17 * * *',
  'journal-anniversary': '0 8 * * *',
  'sankalpa-checkin': '30 1 * * *',
  'weekly-summary': '0 1 * * 0',
};

// Background jobs that were moved off a reminder's minute. Nobody is waiting for these at a fixed time.
const MOVED = {
  'observance-schedule': '8 6 * * *',
  'sync-live-darshans': '8 5 * * *',
  'check-live-darshans': '38 5 * * *',
  'telemetry-audit': '9 */4 * * *',
} as const;

// "H:M" slots a simple cron expression fires at (a plain number, a step or a star, which is all vercel.json uses).
function slots(schedule: string): Set<string> {
  const [minute, hour] = schedule.split(' ');
  const expand = (field: string, max: number) =>
    field.startsWith('*/')
      ? Array.from({ length: Math.ceil(max / Number(field.slice(2))) }, (_, i) => i * Number(field.slice(2)))
      : field === '*' ? Array.from({ length: max }, (_, i) => i) : [Number(field)];
  const result = new Set<string>();
  for (const h of expand(hour, 24)) for (const m of expand(minute, 60)) result.add(`${h}:${m}`);
  return result;
}

describe('vercel.json cron schedules', () => {
  it('no two crons share an identical schedule', () => {
    const bySchedule = new Map<string, string[]>();
    for (const cron of crons) bySchedule.set(cron.schedule, [...(bySchedule.get(cron.schedule) ?? []), cron.path]);
    const shared = [...bySchedule].filter(([, paths]) => paths.length > 1);
    expect(shared).toEqual([]);
  });

  it('reminder delivery times are unchanged', () => {
    for (const [name, schedule] of Object.entries(REMINDER_SCHEDULES)) {
      const cron = crons.find((candidate) => route(candidate) === name);
      expect(cron, `${name} is missing from vercel.json`).toBeDefined();
      expect(cron!.schedule, `${name} moved`).toBe(schedule);
    }
  });

  it('the moved background jobs run at their new minute', () => {
    for (const [name, schedule] of Object.entries(MOVED)) {
      expect(crons.find((candidate) => route(candidate) === name)?.schedule, name).toBe(schedule);
    }
  });

  it('no moved job shares a minute with a reminder', () => {
    const reminderSlots = new Set(Object.values(REMINDER_SCHEDULES).flatMap((s) => [...slots(s)]));
    for (const [name, schedule] of Object.entries(MOVED)) {
      const clash = [...slots(schedule)].filter((slot) => reminderSlots.has(slot));
      expect(clash, `${name} shares ${clash.join(', ')} with a reminder`).toEqual([]);
    }
  });

  it('no moved job lands on a pg_cron minute of the notification pipeline', () => {
    // resolver :01 :11 ..., dispatch :03 :13 ..., quiz :05 :15 ..., social tick :07 :22 :37 :52 (every 10 or 15 min).
    const busy = new Set([1, 3, 5, 7, 11, 13, 15, 21, 22, 23, 25, 31, 33, 35, 37, 41, 43, 45, 51, 52, 53, 55]);
    for (const [name, schedule] of Object.entries(MOVED)) {
      const minute = Number(schedule.split(' ')[0]);
      expect(busy.has(minute), `${name} runs at minute ${minute}`).toBe(false);
    }
  });
});
