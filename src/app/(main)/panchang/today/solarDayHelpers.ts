import { dateToJde, getSolarApparentLongitude } from '@sangam/panchang-engine';

export const MINUTES_PER_DAY = 1440;
const RAD = Math.PI / 180;
const OBLIQUITY_RAD = 23.4393 * RAD;

export type SolarGeometryInput = {
  latitudeDeg: number;
  declinationRad: number;
  noonMinutes: number;
};

export function wrapMinutes(minutes: number): number {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function isWithinMinutes(minutes: number, start: number, end: number): boolean {
  const m = wrapMinutes(minutes);
  return start <= end ? m >= start && m < end : m >= start || m < end;
}

export function parseClockMinutes(text: string | null | undefined): number | null {
  const match = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(text ?? '');
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  return (hour % 12) * 60 + (/PM/i.test(match[3]) ? 720 : 0) + minute;
}

export function parseClockRange(text: string | null | undefined): [number, number] | null {
  const parts = (text ?? '').split(/\s*[–-]\s*/);
  if (parts.length !== 2) return null;
  const start = parseClockMinutes(parts[0]);
  const end = parseClockMinutes(parts[1]);
  return start === null || end === null ? null : [start, end];
}

export function declinationForDate(date: Date): number {
  const t = (dateToJde(date) - 2451545.0) / 36525.0;
  return Math.asin(Math.sin(OBLIQUITY_RAD) * Math.sin(getSolarApparentLongitude(t)));
}

export function sunAltitudeDeg(minutes: number, geo: SolarGeometryInput): number {
  const lat = geo.latitudeDeg * RAD;
  const h = ((minutes - geo.noonMinutes) / 4) * RAD;
  const sinAlt =
    Math.sin(lat) * Math.sin(geo.declinationRad) +
    Math.cos(lat) * Math.cos(geo.declinationRad) * Math.cos(h);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
}

export function minutesNowInTimezone(timezone: string, now: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return hour * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function formatClock(minutes: number): string {
  const m = Math.round(wrapMinutes(minutes)) % MINUTES_PER_DAY;
  const hour = Math.floor(m / 60);
  return `${hour % 12 || 12}:${String(m % 60).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export function moonPhaseName(frac: number): string {
  const f = ((frac % 1) + 1) % 1;
  if (f < 0.03 || f > 0.97) return 'Amavasya · New Moon';
  if (f < 0.22) return 'Waxing Crescent';
  if (f < 0.28) return 'First Quarter';
  if (f < 0.47) return 'Waxing Gibbous';
  if (f < 0.53) return 'Purnima · Full Moon';
  if (f < 0.72) return 'Waning Gibbous';
  if (f < 0.78) return 'Last Quarter';
  return 'Waning Crescent';
}
