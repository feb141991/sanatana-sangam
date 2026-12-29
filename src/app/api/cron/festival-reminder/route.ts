import { getObservancePipelineMode } from '@/lib/observance-pipeline-mode';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushNotification } from '@/lib/push-server';
import { buildNotificationSafetyResponse, getNotificationSafetyState } from '@/lib/notification-safety';
import { canSendInLocalWindow, getLocalDateIso, isoDateDiff, resolveTimeZone } from '@/lib/sacred-time';
import {
  buildObservanceActionPath,
  buildObservancePreviewRow,
  fetchReadingMethods,
  fetchReviewedObservancesForNotifications,
  type ObservanceNotificationPreview,
} from '@/lib/observance-notification-source';
import { fetchIncompleteSeriesOccurrenceIds } from '@/lib/calendar/observance-series-eligibility';
import { ownReading } from '@/lib/calendar/own-reading';
import { fetchMemberObservances, MEMBER_PLACE_COLUMNS } from '@/lib/member-observances';
import { shiftCivilDate } from '@/lib/observance-timing';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { SUPABASE_CRON_TIMEOUT_MS, supabaseGlobalOptions } from '@/lib/supabase-timeouts';

// The job runs every hour and reaches each member between 09:00 and 11:59 on their own clock. The first run in that window
// sends; the later ones are refused by the notification key, and catch a member whose quiet hours or a failed run got in
// the way.
const TARGET_LOCAL_HOUR = 10;
const TOLERANCE_HOURS = 1;

function isMissingObservanceModel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /observance_occurrences|observance_definitions/i.test(message);
}

function buildFestivalReminderBody(tradition: string | null | undefined, festivalName: string, festivalDescription: string, festivalDate: string, daysAway: number) {
  const tomorrowTailByTradition: Record<string, string> = {
    hindu: 'Prepare your darshan, observance, and family rhythm.',
    sikh: 'Plan your gurudwara visit, seva, or family remembrance.',
    buddhist: 'Plan your reflection, prayer, or community observance.',
    jain: 'Plan your darshan, pratikraman, or family observance.',
    all: 'Set aside a little time to remember and prepare well.',
  };

  if (daysAway === 0) {
    return `${festivalDescription}. Today is ${festivalName}. May your celebrations bring joy and spiritual peace.`;
  }

  if (daysAway === 1) {
    return `${festivalDescription}. ${tomorrowTailByTradition[tradition ?? 'all'] ?? tomorrowTailByTradition.all}`;
  }

  return `${festivalName} is coming up on ${new Date(festivalDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}. Set aside a little time to prepare well.`;
}

// ─── Festival Reminder Cron ───────────────────────────────────────────────────
// Schedule: every hour (vercel.json); a member is reached in the morning of their own time zone.
// Reminds of festivals that fall today or tomorrow by the member's own date, on the day of the member's own town
// (member-observances.ts). Sends only tradition-relevant or shared festivals.
// The app notification surfaces read from this notifications table.

async function handleGET(request: Request) {
  // Verify this is called by Vercel Cron (not a random request).
  // Vercel automatically adds "Authorization: Bearer <CRON_SECRET>" if CRON_SECRET
  // is set in the project's environment variables. If CRON_SECRET is not set we skip
  // the check so the route still runs in preview / early-setup environments.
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
    return NextResponse.json(
      { error: 'Supabase cron environment is missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY' },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, supabaseGlobalOptions(SUPABASE_CRON_TIMEOUT_MS));
  const { isDryRun, skipDelivery, disabledReason } = getNotificationSafetyState('festival', request);

  const pipelineMode = getObservancePipelineMode('festival');
  if (pipelineMode === 'schedule') {
    return NextResponse.json({
      message: 'Pipeline mode is schedule; festival reminders handled by scheduled dispatcher',
      sent: 0,
      pipelineMode: 'schedule',
    });
  }
  if (pipelineMode === 'disabled') {
    return NextResponse.json({
      message: 'Festival reminders disabled via pipeline mode',
      sent: 0,
      pipelineMode: 'disabled',
    });
  }

  try {
    const baseUrl = new URL(request.url).origin;
    const previewDays = Math.max(0, Math.min(30, Number(new URL(request.url).searchParams.get('previewDays') ?? 0) || 0));
    const now = new Date();

    // A look at the reference calendar's coming days. It writes to nobody.
    if (isDryRun && previewDays > 0) {
      const {
        observances: reviewedFestivals,
        error: observanceError,
      } = await fetchReviewedObservancesForNotifications(supabase, ['major', 'regional']);

      if (observanceError && !isMissingObservanceModel(observanceError)) {
        console.error('Festival cron reviewed observances query failed:', observanceError);
        return NextResponse.json(
          { error: `Reviewed observances query failed: ${observanceError.message}` },
          { status: 500 }
        );
      }

      if (observanceError && isMissingObservanceModel(observanceError)) {
        console.error('Festival cron observance model missing; refusing static fallback for push notifications');
        return NextResponse.json({
          message: 'Reviewed observance model unavailable; festival push skipped',
          sent: 0,
        });
      }

      // Reject occurrences whose parent multi-day series (e.g. Navratri,
      // Diwali-five-days) is currently incomplete/under_review, so a
      // reviewed-and-published single occurrence never gets notified while a
      // sibling in the same series is missing, disputed, or unreviewed.
      const incompleteSeriesIds = await fetchIncompleteSeriesOccurrenceIds(
        supabase,
        reviewedFestivals.map((f) => f.slug),
        reviewedFestivals.map((f) => f.date),
      );
      const festivals = incompleteSeriesIds.size === 0
        ? reviewedFestivals
        : reviewedFestivals.filter((f) => !f.id || !incompleteSeriesIds.has(f.id));

      if (festivals.length === 0) {
        return NextResponse.json({ message: 'No reviewed festivals eligible for reminder', sent: 0 });
      }

      const localDate = getLocalDateIso(now, 'UTC');
      const previewRows = festivals
        .map((festival) => {
          const daysAway = isoDateDiff(festival.date, localDate);
          if (daysAway < 0 || daysAway > previewDays) return null;
          const notificationKey = `festival:${festival.id}:${daysAway}:${localDate}`;
          return buildObservancePreviewRow(festival, 'general', daysAway, localDate, notificationKey);
        })
        .filter((row): row is ObservanceNotificationPreview => Boolean(row));

      return NextResponse.json(buildNotificationSafetyResponse('festival', { isDryRun, isDisabled: false, skipDelivery: true }, {
        wouldSendCount: previewRows.length,
        preview: previewRows.slice(0, 100),
      }));
    }

    // Fetch all user IDs
    const { data: users, error: usersError } = await supabase
      .from('profiles')
      .select(`id, tradition, sampradaya, ${MEMBER_PLACE_COLUMNS}, wants_festival_reminders, notification_quiet_hours_start, notification_quiet_hours_end`);

    if (usersError) {
      console.error('Festival cron users query failed:', usersError);
      return NextResponse.json(
        { error: `Profiles query failed: ${usersError.message}` },
        { status: 500 }
      );
    }

    if (!users || users.length === 0) {
      return NextResponse.json({ message: 'No users', sent: 0 });
    }

    const eligibleUsers = users.filter((user) => {
      const timeZone = resolveTimeZone((user as any).timezone);
      if ((user as any).wants_festival_reminders !== true) return false;
      return canSendInLocalWindow(
        now,
        timeZone,
        TARGET_LOCAL_HOUR,
        (user as any).notification_quiet_hours_start ?? null,
        (user as any).notification_quiet_hours_end ?? null,
        TOLERANCE_HOURS,
      );
    });

    if (eligibleUsers.length === 0) {
      return NextResponse.json({ message: 'No users in the local reminder window', sent: 0 });
    }

    const notifications: Array<{
      user_id: string;
      title: string;
      body: string;
      emoji: string;
      type: 'festival';
      action_url: string;
      notification_key: string;
      local_date: string;
      sent_timezone: string;
      festival_id: string;
      _action_url: string;
    }> = [];
    const previewRows: ObservanceNotificationPreview[] = [];

    const methodsOf = await fetchReadingMethods(supabase);

    // Somebody's date is yesterday's or tomorrow's in UTC, and tomorrow is reminded of too.
    const utcToday = now.toISOString().slice(0, 10);
    const memberDays = await fetchMemberObservances(supabase, eligibleUsers as any[], ['major', 'regional'], {
      fromDate: shiftCivilDate(utcToday, -1) ?? utcToday,
      toDate: shiftCivilDate(utcToday, 2) ?? utcToday,
    });
    if (memberDays.error) {
      console.error('Festival cron observances query failed:', memberDays.error);
      if (isMissingObservanceModel(memberDays.error)) {
        return NextResponse.json({ message: 'Reviewed observance model unavailable; festival push skipped', sent: 0 });
      }
      return NextResponse.json(
        { error: `Reviewed observances query failed: ${memberDays.error.message}` },
        { status: 500 }
      );
    }

    for (const user of eligibleUsers) {
      const timeZone = resolveTimeZone((user as any).timezone);
      const localDate = getLocalDateIso(now, timeZone);
      const userTradition = (user as any).tradition ?? null;

      for (const festival of ownReading(memberDays.of(user as any), methodsOf((user as any).sampradaya), { onlyIfSure: true }).rows) {
        const festivalTradition = (festival as any).tradition ?? null;
        const isRelevantTradition = !userTradition
          || !festivalTradition
          || festivalTradition === 'all'
          || festivalTradition === userTradition;
        if (!isRelevantTradition) continue;

        const daysAway = isoDateDiff(festival.date, localDate);
        if (daysAway !== 0 && daysAway !== 1) continue;

        const actionPath = buildObservanceActionPath(festival);
        const notificationKey = `festival:${festival.id}:${daysAway}:${localDate}`;
        previewRows.push(buildObservancePreviewRow(festival, 'general', daysAway, localDate, notificationKey));

        notifications.push({
          user_id: user.id,
          title: daysAway === 0
            ? `${festival.emoji} ${festival.name} — Today!`
            : daysAway === 1
            ? `${festival.emoji} ${festival.name} — Tomorrow!`
            : `${festival.emoji} ${festival.name} — In ${daysAway} days`,
          body: buildFestivalReminderBody(festivalTradition, festival.name, festival.description, festival.date, daysAway),
          emoji: festival.emoji,
          type: 'festival',
          action_url: actionPath,
          notification_key: notificationKey,
          local_date: localDate,
          sent_timezone: timeZone,
          festival_id: String(festival.id ?? ''),
          _action_url: new URL(actionPath, baseUrl).toString(),
        });
      }
    }

    if (notifications.length === 0) {
      return NextResponse.json({ message: 'No festivals due in local reminder windows', sent: 0 });
    }

    if (isDryRun || skipDelivery) {
      return NextResponse.json(buildNotificationSafetyResponse('festival', { isDryRun, isDisabled: skipDelivery, skipDelivery, disabledReason }, {
        eligibleCount: eligibleUsers.length,
        skippedCount: users.length - eligibleUsers.length,
        wouldSendCount: notifications.length,
        preview: previewRows.slice(0, 100),
      }));
    }

    let totalInserted = 0;
    let totalPushTargets = 0;

    for (let i = 0; i < notifications.length; i += 100) {
      const batch = notifications.slice(i, i + 100);
      const { data: insertedRows, error: insertError } = await supabase
        .from('notifications')
        .upsert(batch.map(({ festival_id: _festivalId, _action_url: _actionUrl, ...notification }) => notification), {
          onConflict: 'user_id,notification_key',
          ignoreDuplicates: true,
        })
        .select('id, user_id, title, body, notification_key');

      if (insertError) {
        console.error('Festival cron notification insert failed:', insertError);
        return NextResponse.json(
          { error: `Notification insert failed: ${insertError.message}` },
          { status: 500 }
        );
      }

      totalInserted += insertedRows?.length ?? 0;

      const pushBatches = new Map<string, { title: string; body: string; url: string; userIds: string[]; festivalId: string; notificationKeysByUserId: Record<string, string>; notificationIdsByUserId: Record<string, string> }>();
      for (const row of insertedRows ?? []) {
        const source = batch.find((notification) => notification.notification_key === row.notification_key && notification.user_id === row.user_id);
        if (!source) continue;
        const key = `${source.title}::${source.body}::${source.festival_id}::${source._action_url}`;
        if (!pushBatches.has(key)) {
          pushBatches.set(key, {
            title: source.title,
            body: source.body,
            url: source._action_url,
            userIds: [],
            festivalId: source.festival_id,
            notificationKeysByUserId: {},
            notificationIdsByUserId: {},
          });
        }
        const pushBatch = pushBatches.get(key)!;
        pushBatch.userIds.push(row.user_id);
        pushBatch.notificationIdsByUserId[row.user_id] = row.id;
        pushBatch.notificationKeysByUserId[row.user_id] = source.notification_key;
      }

      for (const pushBatch of pushBatches.values()) {
        const pushResult = await sendPushNotification({
          userIds: pushBatch.userIds,
          title: pushBatch.title,
          body: pushBatch.body,
          url: pushBatch.url,
          data: {
            type: 'festival',
            festival_id: pushBatch.festivalId,
          },
        }, { 
          type: 'festival',
          notificationKeysByUserId: pushBatch.notificationKeysByUserId,
          notificationIdsByUserId: pushBatch.notificationIdsByUserId,
        });
        totalPushTargets += pushResult.sent;
      }
    }

    return NextResponse.json({
      message: `Festival reminders sent`,
      festivals: [...new Set(notifications.map((notification) => notification.title))],
      towns_without_dates: memberDays.townsWithoutDates,
      users:    users.length,
      inserted: totalInserted,
      push_targets: totalPushTargets,
    });
  } catch (error) {
    console.error('Festival cron crashed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Festival cron crashed' },
      { status: 500 }
    );
  }
}

export const GET = withCronTelemetry('/api/cron/festival-reminder', handleGET);
