// Festival Email Cron – sends reminder emails 3 days before festivals.
// The day is the one of the member's own town, and "3 days" is counted on their own date (member-observances.ts).
// Not scheduled in vercel.json: switching a marketing e-mail on is the founder's decision.
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { enqueueShoonayaEmail } from '@/lib/email-outbox';
import { isFestivalPublishable, lookupFestivalData } from '@/lib/festival-data';
import { isObservanceForTradition } from '@/lib/observance-tradition';
import { RULED_SLUGS } from '@/lib/marketing/sources/published-observance';
import { ownReading } from '@/lib/calendar/own-reading';
import { fetchMemberObservances, MEMBER_PLACE_COLUMNS, type MemberPlace } from '@/lib/member-observances';
import { fetchReadingMethods, type ReviewedObservance } from '@/lib/observance-notification-source';
import { shiftCivilDate } from '@/lib/observance-timing';
import { getLocalDateIso, resolveTimeZone } from '@/lib/sacred-time';
import { resolveRecipientEmails } from '@/lib/server/recipient-emails';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { SUPABASE_CRON_TIMEOUT_MS, supabaseGlobalOptions } from '@/lib/supabase-timeouts';

// fetchMemberObservances gives approved, published, not withheld days only. RULED_SLUGS then drops a slug with no rule in
// rules.json (the manual seeds, such as gudi-padwa-ugadi), which the withheld check lets through because it has nothing to
// check. An e-mail cannot be un-sent. See docs/PRD_CALENDAR_MATERIALIZATION_INTEGRITY.md §10.

const DAYS_BEFORE = 3;
// A delivery-volume choice, applied after every filter so a day that may not be sent never takes a place.
const MAX_PER_EMAIL_RUN = 3;

const APP_BASE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.shoonaya.com';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';


function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/** A civil date as "Wednesday 13 January". */
function weekdayAndDay(date: string): string {
  const day = new Date(`${date}T12:00:00Z`);
  return `${WEEKDAYS[day.getUTCDay()]} ${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}`;
}

/**
 * The page about this day: a vrat guide, or a festival page whose text has been approved. Both open in the app as well
 * as on the website. Otherwise Panchang.
 */
function linkFor(fest: ReviewedObservance): string {
  const slug = fest.route_slug ?? fest.slug;
  if (slug && fest.route_kind === 'vrat') return `/vrat/${slug}`;
  const card = slug ? lookupFestivalData(slug) : null;
  return card && isFestivalPublishable(card) ? `/festival/${slug}` : '/panchang';
}

async function handleGET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'Missing Supabase config' }, { status: 500 });
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, supabaseGlobalOptions(SUPABASE_CRON_TIMEOUT_MS));

  // ----- Users opted-in for festival emails -----
  // profiles carries no email column (see src/lib/server/recipient-emails.ts) --
  // resolve eligible profile IDs first, then look up email via auth.users
  // separately, in that order, so the RPC is only ever called with IDs already
  // filtered to this specific eligible set.
  const { data: candidateProfiles, error: profilesError } = await supabase
    .from('profiles')
    .select(`id, full_name, tradition, sampradaya, unsubscribe_token, ${MEMBER_PLACE_COLUMNS}`)
    .eq('email_festivals', true);

  if (profilesError) {
    return NextResponse.json({ error: profilesError.message }, { status: 500 });
  }

  interface CandidateProfile extends MemberPlace {
    id: string;
    full_name: string | null;
    tradition: string | null;
    sampradaya: string | null;
    unsubscribe_token: string | null;
  }
  interface EmailableProfile extends CandidateProfile {
    email: string;
  }

  const profiles = (candidateProfiles ?? []) as unknown as CandidateProfile[];
  if (!profiles.length) {
    return NextResponse.json({ message: 'No members opted in', queued: 0, alreadyQueued: 0, failed: 0 });
  }
  const emailByUserId = await resolveRecipientEmails(supabase, profiles.map(p => p.id));

  const users: EmailableProfile[] = profiles
    .map(p => ({ ...p, email: emailByUserId[p.id] ?? '' }))
    .filter((u): u is EmailableProfile => Boolean(u.email) && !u.email.endsWith('@whatsapp.shoonaya.app'));

  // ----- Each member's festivals, 3 days from their own date -----
  const now = new Date();
  const utcToday = now.toISOString().slice(0, 10);
  // Somebody's date is yesterday's or tomorrow's in UTC.
  const memberDays = await fetchMemberObservances(supabase, users, ['major', 'regional', 'vrat'], {
    fromDate: shiftCivilDate(utcToday, DAYS_BEFORE - 1) ?? utcToday,
    toDate: shiftCivilDate(utcToday, DAYS_BEFORE + 1) ?? utcToday,
  });
  if (memberDays.error) {
    return NextResponse.json({ error: memberDays.error.message }, { status: 500 });
  }
  const methodsOf = await fetchReadingMethods(supabase);
  const mails = users.flatMap(user => {
    const targetDate = shiftCivilDate(getLocalDateIso(now, resolveTimeZone(user.timezone)), DAYS_BEFORE);
    return ownReading(memberDays.of(user), methodsOf(user.sampradaya), { onlyIfSure: true }).rows
      .filter(day => day.date === targetDate && RULED_SLUGS.has(day.slug ?? ''))
      .filter(day => isObservanceForTradition(day.tradition, user.tradition))
      .slice(0, MAX_PER_EMAIL_RUN)
      .map(fest => ({ user, fest }));
  });
  if (!mails.length) {
    return NextResponse.json({
      message: 'No festivals in 3 days', queued: 0, alreadyQueued: 0, failed: 0, towns_without_dates: memberDays.townsWithoutDates,
    });
  }

  let totalQueued = 0;
  let totalAlreadyQueued = 0;
  let totalFailed = 0;

  const contentOf = (fest: ReviewedObservance) => {
    // The date, never "in 3 days": an e-mail is often read a day or two later.
    const subject = `${fest.name} is on ${weekdayAndDay(fest.date)}`;
    const link = linkFor(fest);
    return {
      subject,
      // Only the definition's own description is used. There is no sourced per-festival practice list, so none is shown.
      body: fest.description?.trim() || 'Open Shoonaya to see the day.',
      ctaText: link === '/panchang' ? 'Open Panchang' : 'See the day',
      ctaUrl: new URL(link, APP_BASE).toString(),
    };
  };

  for (const batch of chunk(mails, 50)) {
    const results = await Promise.allSettled(
      batch.map(async ({ user, fest }) => {
        const { subject, body, ctaText, ctaUrl } = contentOf(fest);
        const unsub = new URL('/api/unsubscribe', APP_BASE);
        if (user.unsubscribe_token) unsub.searchParams.set('token', user.unsubscribe_token);
        return enqueueShoonayaEmail({
          idempotencyKey: `festival-reminder:${user.id}:${fest.id}`,
          to: user.email,
          recipientUserId: user.id,
          templateKey: 'festival_reminder',
          emailClass: 'marketing',
          marketingCategory: 'festivals',
          content: {
            subject,
            shloka: '',
            meaning: '',
            title: subject,
            body,
            ctaText,
            ctaUrl,
            ...(user.unsubscribe_token ? { unsubUrl: unsub.toString(), unsubType: 'festivals' as const } : {}),
          },
        });
      })
    );
    for (const result of results) {
      if (result.status === 'rejected') totalFailed += 1;
      else if (result.value === 'queued') totalQueued += 1;
      else totalAlreadyQueued += 1;
    }
    await new Promise(r => setTimeout(r, 200)); // rate‑limit buffer
  }

  // A queued row is not yet a delivered email. The outbox worker owns provider
  // delivery and records sent/suppressed/retried/dead outcomes separately.
  return NextResponse.json({ queued: totalQueued, alreadyQueued: totalAlreadyQueued, failed: totalFailed, towns_without_dates: memberDays.townsWithoutDates });
}

export const GET = withCronTelemetry('/api/cron/festival-email', handleGET);
