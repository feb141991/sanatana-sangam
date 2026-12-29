import { describe, expect, it } from 'vitest';
import {
  buildFamilyOccasionCandidates,
  familyOccasionCopy,
  selectNewFamilyOccasionCandidates,
  type FamilyOccasionEvent,
  type FamilyOccasionMember,
  type FamilyOccasionProfile,
} from './kul-family-occasion-candidate';

// 2027-01-03 00:00 UTC is 05:30 on 3 January in India. The dates below are 5 January.
const NOW = new Date('2027-01-03T00:00:00.000Z');

const profile = (extra: Partial<FamilyOccasionProfile> = {}): FamilyOccasionProfile => ({
  id: 'user-1',
  timezone: 'Asia/Kolkata',
  app_language: 'en',
  date_of_birth: null,
  wants_family_occasion_reminders: true,
  family_occasion_time: '09:00',
  family_occasion_opt_in_generation: 1,
  notification_quiet_hours_start: 22,
  notification_quiet_hours_end: 7,
  ...extra,
});

const event = (extra: Partial<FamilyOccasionEvent> = {}): FamilyOccasionEvent => ({
  id: 'event-1',
  remembrance_generation: 0,
  kul_id: 'kul-1',
  member_id: null,
  event_type: 'birthday',
  event_date: '1990-01-05',
  recurring: true,
  date_system: 'gregorian',
  masa: null,
  paksha: null,
  tithi: null,
  month_system: null,
  masa_is_adhika: false,
  tithi_resolution: 'sunrise',
  ...extra,
});

const person = (id: string, extra: Partial<FamilyOccasionMember> = {}): FamilyOccasionMember => ({
  id, kul_id: 'kul-1', is_alive: true, spouse_id: null, linked_user_id: null, remembrance_generation: 0, ...extra,
});

function build(input: {
  events?: FamilyOccasionEvent[];
  profiles?: FamilyOccasionProfile[];
  familyMembers?: FamilyOccasionMember[];
  now?: Date;
  location?: boolean;
}) {
  const profiles = input.profiles ?? [profile()];
  return buildFamilyOccasionCandidates({
    profiles,
    memberships: profiles.map((p) => ({ id: `membership-${p.id}`, user_id: p.id, kul_id: 'kul-1' })),
    calendars: [{
      id: 'kul-1', remembrance_generation: 0,
      calendar_latitude: input.location === false ? null : 23.1765,
      calendar_longitude: input.location === false ? null : 75.7885,
      calendar_timezone: 'Asia/Kolkata', calendar_month_system: 'amanta',
    }],
    events: input.events ?? [event()],
    familyMembers: input.familyMembers ?? [],
    now: input.now ?? NOW,
  });
}

const sent = (result: ReturnType<typeof build>) =>
  result.candidates.map((c) => [c.local_date, c.scheduled_for, c.body]).sort();

describe('family birthday and anniversary reminders', () => {
  it('queues the day before and the day, at the chosen time in the person’s zone', () => {
    const result = build({});
    expect(sent(result)).toEqual([
      ['2027-01-04', '2027-01-04T03:30:00.000Z', 'Someone in your family has a birthday tomorrow. Open Shoonaya to see who.'],
      ['2027-01-05', '2027-01-05T03:30:00.000Z', 'Someone in your family has a birthday today. Open Shoonaya to see who.'],
    ]);
    expect(result.candidates[0]).toMatchObject({
      event_type: 'family_occasion', action_url: '/kul?section=home', title: 'A family date tomorrow', language: 'en',
    });
    expect(result.candidates.every((c) => !c.event_instance!.includes(':'))).toBe(true);
  });

  it('sends nothing to someone who has not turned it on', () => {
    expect(build({ profiles: [profile({ wants_family_occasion_reminders: false })] }).candidates).toEqual([]);
  });

  it('sends nothing for a person marked as passed away, or one the family list does not hold', () => {
    const events = [event({ member_id: 'papa' })];
    expect(build({ events, familyMembers: [person('papa', { is_alive: false })] }).candidates).toEqual([]);
    expect(build({ events, familyMembers: [] }).candidates).toEqual([]);
    expect(build({ events, familyMembers: [person('papa')] }).candidates).toHaveLength(2);
  });

  it('sends no anniversary reminder once either partner has passed away', () => {
    const events = [event({ event_type: 'anniversary', member_id: 'a' })];
    for (const familyMembers of [
      [person('a', { spouse_id: 'b' }), person('b', { is_alive: false })],
      [person('a'), person('b', { is_alive: false, spouse_id: 'a' })],
    ]) {
      expect(build({ events, familyMembers }).candidates).toEqual([]);
    }
    expect(build({ events, familyMembers: [person('a', { spouse_id: 'b' }), person('b')] }).candidates).toHaveLength(2);
  });

  it('does not remind a person of their own birthday', () => {
    const linked = build({ events: [event({ member_id: 'me' })], familyMembers: [person('me', { linked_user_id: 'user-1' })] });
    expect(linked.candidates).toEqual([]);
    // Not linked to an account, but it is the day and month on their own profile.
    expect(build({ profiles: [profile({ date_of_birth: '1985-01-05' })] }).candidates).toEqual([]);
    // Their anniversary on that day is still theirs to be reminded of.
    expect(build({
      profiles: [profile({ date_of_birth: '1985-01-05' })],
      events: [event({ event_type: 'anniversary' })],
    }).candidates).toHaveLength(2);
  });

  it('tells other family members about a linked person’s birthday', () => {
    const result = build({
      profiles: [profile(), profile({ id: 'user-2' })],
      events: [event({ member_id: 'me' })],
      familyMembers: [person('me', { linked_user_id: 'user-1' })],
    });
    expect(result.candidates.map((c) => c.user_id)).toEqual(['user-2', 'user-2']);
  });

  it('queues only what is due within three days', () => {
    expect(build({ events: [event({ event_date: '1990-01-20' })] }).candidates).toEqual([]);
  });

  it('does not send late: a date added on the day after the chosen time waits for next year', () => {
    expect(build({ now: new Date('2027-01-05T04:00:00.000Z') }).candidates).toEqual([]);
  });

  it('keeps a one-time date to that one day', () => {
    const oneTime = (date: string) => build({ events: [event({ recurring: false, event_date: date })] });
    expect(oneTime('2027-01-05').candidates).toHaveLength(2);
    const past = oneTime('2026-01-05');
    expect(past.candidates).toEqual([]);
    expect(past.unresolvedCount).toBe(0);
  });

  it('reminds on 28 February for a 29 February date in other years', () => {
    const result = build({ events: [event({ event_date: '1992-02-29' })], now: new Date('2027-02-26T00:00:00.000Z') });
    expect(result.candidates.map((c) => c.local_date).sort()).toEqual(['2027-02-27', '2027-02-28']);
  });

  it('finds a lunar date with the family’s calendar, by the sunrise rule', () => {
    // Chaitra Shukla Dashami 2027: the sunrise rule gives 16 April.
    const events = [event({
      date_system: 'tithi', event_date: '2026-03-28', masa: 1, paksha: 'shukla', tithi: 10, month_system: 'amanta',
    })];
    const now = new Date('2027-04-14T00:00:00.000Z');
    expect(build({ events, now }).candidates.map((c) => c.local_date).sort()).toEqual(['2027-04-15', '2027-04-16']);
    const unplaced = build({ events, now, location: false });
    expect(unplaced.candidates).toEqual([]);
    expect(unplaced.unresolvedCount).toBe(1);
  });

  it('still sends the day’s reminder where it is earlier than in the family’s calendar', () => {
    // 08:45 on 5 January in Honolulu is already 6 January in India.
    const result = build({
      profiles: [profile({ timezone: 'Pacific/Honolulu' })],
      now: new Date('2027-01-05T18:45:00.000Z'),
    });
    expect(result.candidates.map((c) => [c.local_date, c.scheduled_for])).toEqual([['2027-01-05', '2027-01-05T19:00:00.000Z']]);
  });

  it('moves past a quiet window on the same day, and drops a reminder that would slip to the next', () => {
    const later = build({ profiles: [profile({ notification_quiet_hours_start: 8, notification_quiet_hours_end: 12 })] });
    expect(later.candidates.map((c) => c.scheduled_for).sort()).toEqual(['2027-01-04T07:30:00.000Z', '2027-01-05T07:30:00.000Z']);
    const overnight = build({ profiles: [profile({ notification_quiet_hours_start: 8, notification_quiet_hours_end: 6 })] });
    expect(overnight.candidates).toEqual([]);
  });

  it('says there are several, once, without counting the same date twice', () => {
    const two = build({ events: [event(), event({ id: 'event-2', event_type: 'anniversary' })] });
    expect(two.candidates).toHaveLength(2);
    expect(two.candidates.map((c) => c.body)).toContain('There are family dates today. Open Shoonaya to see them.');
    const twice = build({
      events: [event({ member_id: 'a' }), event({ id: 'event-2', member_id: 'a' })],
      familyMembers: [person('a')],
    });
    expect(twice.candidates.map((c) => c.body)).toContain('Someone in your family has a birthday today. Open Shoonaya to see who.');
  });

  it('speaks Hindi to Hindi profiles and English to Punjabi ones, and never names anyone', () => {
    expect(familyOccasionCopy('hi', 1, { birthdays: 1, anniversaries: 0 })).toEqual({
      title: 'कल परिवार का एक खास दिन',
      body: 'कल आपके परिवार में किसी का जन्मदिन है। किसका है, Shoonaya में देखें।',
      language: 'hi',
    });
    expect(familyOccasionCopy('pa', 0, { birthdays: 0, anniversaries: 1 })).toEqual({
      title: 'A family date today',
      body: 'There is an anniversary in your family today. Open Shoonaya to see whose.',
      language: 'en',
    });
  });

  it('records what it was built from, so the database can refuse a stale one', () => {
    const [candidate] = build({ events: [event({ member_id: 'a' })], familyMembers: [person('a', { remembrance_generation: 3 })] }).candidates;
    expect(candidate.metadata).toMatchObject({
      lead_days: 1, local_date: '2027-01-04', profile_generation: 1, reminder_time: '09:00',
      event_ids: ['event-1'], kul_ids: ['kul-1'],
      event_sources: [{
        event_id: 'event-1', membership_id: 'membership-user-1', member_id: 'a', member_generation: 3,
        occurrence_date: '2027-01-05', event_date: '1990-01-05', event_type: 'birthday',
      }],
    });
  });
});

describe('which planned reminders are new', () => {
  const [planned] = build({}).candidates;
  const now = new Date(Date.parse(planned.scheduled_for) - 60 * 60 * 1000);
  const row = (status: string, instance = planned.event_instance!, scheduledFor: string | null = planned.scheduled_for) =>
    ({ user_id: planned.user_id, local_date: planned.local_date, event_instance: instance, status, scheduled_for: scheduledFor });

  it('leaves alone one already queued, sent or suppressed', () => {
    for (const status of ['pending', 'accepted', 'suppressed', 'expired']) {
      expect(selectNewFamilyOccasionCandidates([planned], [row(status)], now)).toEqual([]);
    }
    expect(selectNewFamilyOccasionCandidates([planned], [], now)).toEqual([planned]);
  });

  it('queues it again under a new revision when every earlier copy was cancelled', () => {
    expect(selectNewFamilyOccasionCandidates([planned], [row('cancelled')], now)[0].event_instance).toBe(`${planned.event_instance}.r1`);
    const twice = [row('cancelled'), row('cancelled', `${planned.event_instance}.r1`)];
    expect(selectNewFamilyOccasionCandidates([planned], twice, now)[0].event_instance).toBe(`${planned.event_instance}.r2`);
    expect(selectNewFamilyOccasionCandidates([planned], [...twice, row('pending', `${planned.event_instance}.r2`)], now)).toEqual([]);
  });

  it('sends nothing more once that reminder has gone out, even if the time or time zone is changed afterwards', () => {
    const sent = row('accepted', 'eve-sent-before-the-change', new Date(now.getTime() - 1000).toISOString());
    expect(selectNewFamilyOccasionCandidates([planned], [sent], now)).toEqual([]);
    // Still waiting to go out (a newer plan replaces it), or the other reminder of the pair: planned as usual.
    const waiting = row('accepted', 'eve-waiting', planned.scheduled_for);
    const onTheDay = row('accepted', 'day-already-sent', new Date(now.getTime() - 1000).toISOString());
    expect(selectNewFamilyOccasionCandidates([planned], [waiting, onTheDay], now)).toEqual([planned]);
  });
});
