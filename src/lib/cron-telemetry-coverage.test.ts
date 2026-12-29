import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Origin: 2026-11-12. During a database stall nobody could say how long the cron routes normally run, because only
 * a handful recorded anything. Every cron route now records its duration through `withCronTelemetry`. A new route
 * that does not fails here. The list of exceptions may only shrink; it is empty.
 */
const ROOT = path.resolve(__dirname, '..', '..');
const CRON_DIR = path.join(ROOT, 'src/app/api/cron');
const routes = fs.readdirSync(CRON_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(CRON_DIR, entry.name, 'route.ts')))
  .map((entry) => ({ name: entry.name, source: fs.readFileSync(path.join(CRON_DIR, entry.name, 'route.ts'), 'utf8') }));

const NOT_WRAPPED: string[] = [];

// Routes that run more than a few times a day write only slow or failed runs. Every run still reaches the function log.
const HIGH_FREQUENCY = ['email-outbox', 'sanskara-reminders', 'notification-resolver', 'notification-dispatch',
  'quiz-reminder-candidates', 'social-pipeline-tick', 'telemetry-audit',
  'festival-reminder', 'vrat-reminder', 'kul-family-occasions'];
// Started by pg_cron from the database (cron.job), not by Vercel.
const FROM_PG_CRON = ['notification-resolver', 'notification-dispatch', 'quiz-reminder-candidates', 'social-pipeline-tick'];

function runsPerDay(schedule: string): number {
  const [minute, hour] = schedule.split(' ');
  const count = (field: string, max: number) => (field.startsWith('*/') ? Math.ceil(max / Number(field.slice(2))) : field === '*' ? max : field.split(',').length);
  return count(minute, 60) * count(hour, 24);
}

describe('cron routes record their duration', () => {
  it('finds the cron routes', () => {
    expect(routes.length).toBeGreaterThanOrEqual(40);
  });

  it.each(routes.map((route) => [route.name, route.source] as const))('%s exports its handlers through withCronTelemetry', (name, source) => {
    if (NOT_WRAPPED.includes(name)) return;
    expect(source, `${name} still exports a bare handler`).not.toMatch(/^export (async )?function (GET|POST)\b/m);
    const exported = [...source.matchAll(/^export const (GET|POST) = (\w+)\(/gm)];
    expect(exported.length, `${name} exports no wrapped handler`).toBeGreaterThan(0);
    for (const [, , wrapper] of exported) expect(wrapper).toBe('withCronTelemetry');
    expect(source).toContain("from '@/lib/monitoring/with-cron-telemetry'");
    // The label is the route's own path, so the admin matrix finds it.
    for (const match of source.matchAll(/withCronTelemetry\('([^']+)'/g)) expect(match[1]).toBe(`/api/cron/${name}`);
  });

  it('the exception list stays empty', () => {
    expect(NOT_WRAPPED).toEqual([]);
  });

  it.each(HIGH_FREQUENCY)('%s records only slow or failed runs', (name) => {
    const source = routes.find((route) => route.name === name)!.source;
    expect(source).toMatch(/withCronTelemetry\([^)]*record: 'slow_or_failed'/);
  });

  it('every route that runs more than four times a day in vercel.json is on the high-frequency list', () => {
    const crons: Array<{ path: string; schedule: string }> = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).crons;
    const frequent = crons.filter((cron) => runsPerDay(cron.schedule) > 4).map((cron) => cron.path.replace('/api/cron/', '').split('?')[0]);
    expect(frequent.length).toBeGreaterThan(0);
    for (const name of frequent) expect(HIGH_FREQUENCY, `${name} runs more than four times a day`).toContain(name);
  });

  it('the routes only the rest of the day records in full are not on the high-frequency list by accident', () => {
    for (const name of routes.map((route) => route.name)) {
      if (HIGH_FREQUENCY.includes(name)) continue;
      const source = routes.find((route) => route.name === name)!.source;
      expect(source, `${name} records only slow runs but is not listed as high frequency`).not.toMatch(/record: 'slow_or_failed'/);
    }
  });

  it.each(FROM_PG_CRON)('%s is labelled as started by pg_cron', (name) => {
    expect(routes.find((route) => route.name === name)!.source).toMatch(/triggeredBy: 'pg_cron'/);
  });

  it('no other route claims to be started by pg_cron', () => {
    for (const route of routes) if (!FROM_PG_CRON.includes(route.name)) expect(route.source).not.toMatch(/triggeredBy: 'pg_cron'/);
  });

  it('the admin run-now button tells the route it records the run itself', () => {
    const source = fs.readFileSync(path.join(ROOT, 'src/app/api/admin/crons/route.ts'), 'utf8');
    expect(source).toContain('CRON_TRIGGER_HEADER');
    expect(source).toMatch(/\[CRON_TRIGGER_HEADER\]:\s*'admin_manual'/);
  });
});
