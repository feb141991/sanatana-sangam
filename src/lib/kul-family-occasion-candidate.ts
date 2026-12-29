import { createHash } from 'node:crypto';
import type { NotificationCandidateInsert } from '@/types/database';
import { isHourInQuietWindow, resolveTimeZone, getLocalDateIso } from './sacred-time';
import { localTimeToUtc, shiftCivilDate } from './observance-timing';
import {
  kulTithiRequestKey,
  resolveKulRecurringGregorianDate,
  resolveNextKulTithiDates,
  validateKulCalendarTimezone,
  type KulTithiRequest,
  type KulTithiRule,
} from './native-kul-tithi';

/**
 * Reminders for birthdays and anniversaries saved in a Kutumb: the day before and on the day, at a time the person
 * chose, only for people who turned it on. The text never names anyone (it shows on a lock screen).
 */

const DEFAULT_REMINDER_TIME = '09:00';
const LOCAL_TIME_RE = /^(0[8-9]|1\d|2[01]):[0-5]\d$/;
/** Only reminders due within this time are queued; the job runs hourly. */
export const FAMILY_OCCASION_HORIZON_MS = 72 * 60 * 60 * 1000;
const FAMILY_DATES_PATH = '/kul?section=home';

export type FamilyOccasionType = 'birthday' | 'anniversary';
type LeadDays = 0 | 1;

export type FamilyOccasionProfile = {
  id: string;
  timezone: string | null;
  app_language: string | null;
  /** Used only to leave out the person's own birthday. */
  date_of_birth: string | null;
  wants_family_occasion_reminders: boolean;
  family_occasion_time: string | null;
  family_occasion_opt_in_generation: number;
  notification_quiet_hours_start: number | null;
  notification_quiet_hours_end: number | null;
};
export type FamilyOccasionMembership = { id: string; user_id: string; kul_id: string };
export type FamilyOccasionCalendar = {
  id: string;
  remembrance_generation: number;
  calendar_latitude: number | null;
  calendar_longitude: number | null;
  calendar_timezone: string;
  calendar_month_system: 'amanta' | 'purnimanta';
};
export type FamilyOccasionEvent = {
  id: string;
  remembrance_generation: number;
  kul_id: string;
  member_id: string | null;
  event_type: FamilyOccasionType;
  event_date: string;
  recurring: boolean;
  date_system: 'gregorian' | 'tithi';
  masa: number | null;
  paksha: 'shukla' | 'krishna' | null;
  tithi: number | null;
  month_system: 'amanta' | 'purnimanta' | null;
  masa_is_adhika: boolean;
  tithi_resolution: KulTithiRule;
};
export type FamilyOccasionMember = {
  id: string;
  kul_id: string;
  is_alive: boolean | null;
  spouse_id: string | null;
  linked_user_id: string | null;
  remembrance_generation: number;
};

type Language = 'en' | 'hi';
type Copy = { title: string; body: string };

// Punjabi has no reviewed text for this, so Punjabi users get English.
const COPY: Record<Language, Record<LeadDays, { title: string; birthday: string; anniversary: string; several: string }>> = {
  en: {
    0: {
      title: 'A family date today',
      birthday: 'Someone in your family has a birthday today. Open Shoonaya to see who.',
      anniversary: 'There is an anniversary in your family today. Open Shoonaya to see whose.',
      several: 'There are family dates today. Open Shoonaya to see them.',
    },
    1: {
      title: 'A family date tomorrow',
      birthday: 'Someone in your family has a birthday tomorrow. Open Shoonaya to see who.',
      anniversary: 'There is an anniversary in your family tomorrow. Open Shoonaya to see whose.',
      several: 'There are family dates tomorrow. Open Shoonaya to see them.',
    },
  },
  hi: {
    0: {
      title: 'आज परिवार का एक खास दिन',
      birthday: 'आज आपके परिवार में किसी का जन्मदिन है। किसका है, Shoonaya में देखें।',
      anniversary: 'आज आपके परिवार में एक सालगिरह है। किसकी है, Shoonaya में देखें।',
      several: 'आज आपके परिवार की कुछ खास तारीखें हैं। Shoonaya में देखें।',
    },
    1: {
      title: 'कल परिवार का एक खास दिन',
      birthday: 'कल आपके परिवार में किसी का जन्मदिन है। किसका है, Shoonaya में देखें।',
      anniversary: 'कल आपके परिवार में एक सालगिरह है। किसकी है, Shoonaya में देखें।',
      several: 'कल आपके परिवार की कुछ खास तारीखें हैं। Shoonaya में देखें।',
    },
  },
};

export function familyOccasionCopy(
  language: string | null,
  lead: LeadDays,
  dates: { birthdays: number; anniversaries: number },
): Copy & { language: Language } {
  const spoken: Language = language?.trim().toLowerCase() === 'hi' ? 'hi' : 'en';
  const copy = COPY[spoken][lead];
  const total = dates.birthdays + dates.anniversaries;
  const body = total > 1 ? copy.several : dates.birthdays === 1 ? copy.birthday : copy.anniversary;
  return { title: copy.title, body, language: spoken };
}

function eventTithiRequest(event: FamilyOccasionEvent): KulTithiRequest | null {
  if (
    event.date_system !== 'tithi' || event.masa === null || event.paksha === null ||
    event.tithi === null || event.month_system === null
  ) return null;
  return {
    rule: event.tithi_resolution,
    masa: event.masa,
    paksha: event.paksha,
    tithi: event.tithi,
    monthSystem: event.month_system,
    masaIsAdhika: event.masa_is_adhika,
  };
}

/** The instant to send on `date` in the person's zone, or null if it has passed or cannot be sent that day. */
function planReminder(date: string, profile: FamilyOccasionProfile, now: Date) {
  const timezone = resolveTimeZone(profile.timezone);
  const requested = profile.family_occasion_time ?? DEFAULT_REMINDER_TIME;
  if (!LOCAL_TIME_RE.test(requested)) return null;

  let [hour, minute] = requested.split(':').map(Number);
  const quietStart = profile.notification_quiet_hours_start;
  const quietEnd = profile.notification_quiet_hours_end;
  if (quietStart != null && quietEnd != null && isHourInQuietWindow(hour, quietStart, quietEnd)) {
    const shifted = (quietEnd + 1) % 24;
    // Moving to the next day would make "today" or "tomorrow" wrong, so that reminder is not sent.
    if (shifted <= hour) return null;
    hour = shifted;
  }

  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const scheduledFor = localTimeToUtc(date, time, timezone);
  if (!scheduledFor || scheduledFor.getTime() <= now.getTime()) return null;
  if (getLocalDateIso(scheduledFor, timezone) !== date) return null;
  const next = shiftCivilDate(date, 1);
  const expiresAt = next ? localTimeToUtc(next, '00:00', timezone) : null;
  if (!expiresAt || expiresAt.getTime() < scheduledFor.getTime()) return null;
  return { scheduledFor, expiresAt, timezone };
}

/** Each event's next date on or after `from`, found with the family's own calendar settings. */
function resolveOccurrences(
  events: FamilyOccasionEvent[],
  calendarById: Map<string, FamilyOccasionCalendar>,
  from: string,
): { dates: Map<string, string>; unresolvedCount: number } {
  const dates = new Map<string, string>();
  let unresolvedCount = 0;
  const lunarByKul = new Map<string, Array<{ event: FamilyOccasionEvent; request: KulTithiRequest }>>();

  for (const event of events) {
    if (event.date_system === 'gregorian') {
      const date = resolveKulRecurringGregorianDate(event.event_date, from, event.recurring);
      if (date) dates.set(event.id, date);
      // A one-time date in the past is finished, not unresolved.
      else if (event.recurring) unresolvedCount += 1;
      continue;
    }
    const request = eventTithiRequest(event);
    if (!request) {
      unresolvedCount += 1;
      continue;
    }
    const rows = lunarByKul.get(event.kul_id) ?? [];
    rows.push({ event, request });
    lunarByKul.set(event.kul_id, rows);
  }

  for (const [kulId, rows] of lunarByKul) {
    const calendar = calendarById.get(kulId);
    if (
      !calendar || !validateKulCalendarTimezone(calendar.calendar_timezone) ||
      !Number.isFinite(calendar.calendar_latitude) || !Number.isFinite(calendar.calendar_longitude)
    ) {
      unresolvedCount += rows.length;
      continue;
    }
    try {
      const resolved = resolveNextKulTithiDates(
        rows.map(({ request }) => request),
        from,
        { lat: calendar.calendar_latitude!, lon: calendar.calendar_longitude!, tz: calendar.calendar_timezone },
      );
      for (const { event, request } of rows) {
        const date = resolved.get(kulTithiRequestKey(request))?.civilDate;
        if (date) dates.set(event.id, date);
        else unresolvedCount += 1;
      }
    } catch {
      // One family with an unusable location must not stop the others.
      unresolvedCount += rows.length;
    }
  }
  return { dates, unresolvedCount };
}

export function buildFamilyOccasionCandidates(input: {
  profiles: FamilyOccasionProfile[];
  memberships: FamilyOccasionMembership[];
  calendars: FamilyOccasionCalendar[];
  events: FamilyOccasionEvent[];
  familyMembers: FamilyOccasionMember[];
  now: Date;
}): { candidates: NotificationCandidateInsert[]; unresolvedCount: number } {
  const calendarById = new Map(input.calendars.map((calendar) => [calendar.id, calendar]));
  const memberById = new Map(input.familyMembers.map((member) => [member.id, member]));
  const deceased = input.familyMembers.filter((member) => member.is_alive === false);

  const partnerHasDied = (person: FamilyOccasionMember) => deceased.some(
    (other) => other.kul_id === person.kul_id && (other.id === person.spouse_id || other.spouse_id === person.id),
  );

  const eventsByKul = new Map<string, FamilyOccasionEvent[]>();
  for (const event of input.events) {
    if (event.member_id !== null) {
      const person = memberById.get(event.member_id);
      // A date tied to someone we cannot see is left out: we cannot tell that they are living.
      if (!person || person.kul_id !== event.kul_id || person.is_alive === false) continue;
      if (event.event_type === 'anniversary' && partnerHasDied(person)) continue;
    }
    const rows = eventsByKul.get(event.kul_id) ?? [];
    rows.push(event);
    eventsByKul.set(event.kul_id, rows);
  }

  // Start two days back: it can still be an earlier day where the person is than where the family calendar is.
  const from = shiftCivilDate(getLocalDateIso(input.now, 'UTC'), -2)!;
  const { dates, unresolvedCount } = resolveOccurrences([...eventsByKul.values()].flat(), calendarById, from);

  const isOwnBirthday = (profile: FamilyOccasionProfile, event: FamilyOccasionEvent) => {
    if (event.event_type !== 'birthday') return false;
    const person = event.member_id === null ? undefined : memberById.get(event.member_id);
    if (person?.linked_user_id === profile.id) return true;
    // Most family-tree people are not linked to an account. A birthday on your own birth day is one you know about.
    return event.date_system === 'gregorian' && !!profile.date_of_birth &&
      profile.date_of_birth.slice(5) === event.event_date.slice(5);
  };

  type Group = {
    profile: FamilyOccasionProfile;
    lead: LeadDays;
    localDate: string;
    scheduledFor: Date;
    expiresAt: Date;
    timezone: string;
    sources: Array<{ event: FamilyOccasionEvent; membershipId: string; occurrenceDate: string }>;
  };
  const groups = new Map<string, Group>();
  const profileById = new Map(
    input.profiles.filter((p) => p.wants_family_occasion_reminders === true).map((p) => [p.id, p]),
  );

  for (const membership of input.memberships) {
    const profile = profileById.get(membership.user_id);
    if (!profile) continue;
    for (const event of eventsByKul.get(membership.kul_id) ?? []) {
      const occurrenceDate = dates.get(event.id);
      if (!occurrenceDate || isOwnBirthday(profile, event)) continue;
      for (const lead of [1, 0] as const) {
        const localDate = shiftCivilDate(occurrenceDate, -lead);
        const plan = localDate ? planReminder(localDate, profile, input.now) : null;
        if (!localDate || !plan || plan.scheduledFor.getTime() - input.now.getTime() > FAMILY_OCCASION_HORIZON_MS) continue;
        const key = `${profile.id}:${localDate}:${lead}`;
        const group = groups.get(key) ?? { profile, lead, localDate, ...plan, sources: [] };
        group.sources.push({ event, membershipId: membership.id, occurrenceDate });
        groups.set(key, group);
      }
    }
  }

  const candidates = [...groups.values()].map((group): NotificationCandidateInsert => {
    const { profile, lead, localDate, timezone } = group;
    const sources = [...group.sources].sort((a, b) => a.event.id.localeCompare(b.event.id));
    const eventSources = sources.map(({ event, membershipId, occurrenceDate }) => {
      const person = event.member_id === null ? undefined : memberById.get(event.member_id);
      return {
        event_id: event.id,
        event_generation: event.remembrance_generation,
        event_type: event.event_type,
        kul_id: event.kul_id,
        membership_id: membershipId,
        member_id: event.member_id,
        member_generation: person?.remembrance_generation ?? null,
        event_date: event.event_date,
        date_system: event.date_system,
        occurrence_date: occurrenceDate,
        calendar_generation: calendarById.get(event.kul_id)?.remembrance_generation ?? 0,
      };
    });
    // The same person's date saved twice is one date, not two.
    const distinct = new Map(sources.map(({ event }) => [`${event.event_type}:${event.member_id ?? event.id}`, event.event_type]));
    const types = [...distinct.values()];
    const copy = familyOccasionCopy(profile.app_language, lead, {
      birthdays: types.filter((type) => type === 'birthday').length,
      anniversaries: types.filter((type) => type === 'anniversary').length,
    });
    const reminderTime = profile.family_occasion_time ?? DEFAULT_REMINDER_TIME;
    const fingerprint = createHash('sha256').update(JSON.stringify({
      eventSources,
      generation: profile.family_occasion_opt_in_generation,
      time: reminderTime,
      timezone: profile.timezone,
      language: profile.app_language,
      quietHoursStart: profile.notification_quiet_hours_start,
      quietHoursEnd: profile.notification_quiet_hours_end,
    })).digest('hex').slice(0, 24);

    return {
      user_id: profile.id,
      event_type: 'family_occasion',
      event_id: 'kul-family-occasion',
      // No colons: the notification key is split on them.
      event_instance: `${lead === 0 ? 'day' : 'eve'}-${fingerprint}`,
      local_date: localDate,
      audience_variant: 'general',
      scheduled_for: group.scheduledFor.toISOString(),
      expires_at: group.expiresAt.toISOString(),
      priority: 30,
      title: copy.title,
      body: copy.body,
      action_url: FAMILY_DATES_PATH,
      language: copy.language,
      timezone,
      tradition: null,
      calendar_profile: null,
      source_status: 'user_provided',
      source_refs: {},
      metadata: {
        action_url: FAMILY_DATES_PATH,
        lead_days: lead,
        profile_generation: profile.family_occasion_opt_in_generation,
        reminder_time: reminderTime,
        quiet_hours_start: profile.notification_quiet_hours_start,
        quiet_hours_end: profile.notification_quiet_hours_end,
        event_sources: eventSources,
        event_ids: [...new Set(sources.map((s) => s.event.id))],
        kul_ids: [...new Set(sources.map((s) => s.event.kul_id))],
        local_date: localDate,
        timezone,
        copy_is_private: true,
      },
    };
  });

  return { candidates, unresolvedCount };
}

export type ExistingOccasionCandidate = { user_id: string; local_date: string; event_instance: string; status: string; scheduled_for: string | null };

/**
 * Which planned candidates still need inserting. One already queued, sent or deliberately suppressed is left alone.
 * If every earlier copy was cancelled (the date was changed back, say), it is queued again under a new revision.
 * Once a day's reminder has gone out, nothing else is queued for that person, day and "day before / on the day":
 * a later change of reminder time, time zone or language would otherwise send it a second time.
 */
export function selectNewFamilyOccasionCandidates(
  planned: NotificationCandidateInsert[],
  existing: ExistingOccasionCandidate[],
  now: Date,
): NotificationCandidateInsert[] {
  return planned.flatMap((candidate) => {
    const base = candidate.event_instance ?? '';
    const sameDay = existing.filter((row) => row.user_id === candidate.user_id && row.local_date === candidate.local_date);
    const lead = base.slice(0, base.indexOf('-') + 1);
    const alreadyGone = sameDay.some((row) => row.event_instance.startsWith(lead) && row.status === 'accepted' &&
      row.scheduled_for !== null && Date.parse(row.scheduled_for) <= now.getTime());
    if (alreadyGone) return [];
    const earlier = sameDay.filter((row) => row.event_instance === base || row.event_instance.startsWith(`${base}.r`));
    if (earlier.some((row) => row.status !== 'cancelled')) return [];
    return earlier.length === 0 ? [candidate] : [{ ...candidate, event_instance: `${base}.r${earlier.length}` }];
  });
}
