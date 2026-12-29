import { getObservancePipelineMode } from '@/lib/observance-pipeline-mode';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushNotification } from '@/lib/push-server';
import { buildNotificationSafetyResponse, getNotificationSafetyState } from '@/lib/notification-safety';
import { canSendInLocalWindow, getLocalDateIso, isoDateDiff, resolveTimeZone } from '@/lib/sacred-time';
import {
  buildObservanceActionPath,
  buildObservancePreviewRow,
  buildOccurrenceNotificationKey,
  deduplicateTithiVrats,
  fetchReadingMethods,
  fetchReviewedObservancesForNotifications,
  filterGeneralOccurrenceBackedVrats,
  filterWomenFocusedVrats,
  type ObservanceNotificationAudience,
  type ObservanceNotificationPreview,
  type ReviewedObservance,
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

// ─── Vrat Reminder Cron ──────────────────────────────────────────────────────
// Sends occurrence-backed reminders for reviewed recurring vrats. General
// observances such as Ekadashi/Pradosh/Purnima/Amavasya are sent to all
// eligible Hindu users; women-focused vrats keep a separate audience branch and
// copy while sharing the same reviewed source, time-window, and dedupe plumbing.
// The day is the one of the member's own town (member-observances.ts).

function splitByAudience(observances: ReviewedObservance[]) {
  const vrats = deduplicateTithiVrats(observances);
  return { general: filterGeneralOccurrenceBackedVrats(vrats), female: filterWomenFocusedVrats(vrats) };
}

function buildVratReminderBody(
  vratName: string,
  vratDescription: string,
  daysAway: number,
  audience: ObservanceNotificationAudience,
) {
  if (audience === 'female') {
    if (daysAway === 0) {
      return `${vratDescription || vratName} Today is ${vratName}. Observe your vrat with peace and devotion.`;
    }
    if (daysAway === 1) {
      return `${vratDescription} Prepare according to your family and sampradaya guidance.`;
    }
    return `${vratName} is coming up. Review the vrat guidance and prepare gently.`;
  }

  if (daysAway === 0) {
    return `${vratDescription || vratName} Today is ${vratName}. May your sadhana and practice bring peace and spiritual strength.`;
  }

  if (daysAway === 1) {
    return `${vratDescription} Prepare your sankalpa, meal rhythm, and practice gently.`;
  }

  return `${vratName} is coming up. Review the observance guidance and prepare your practice.`;
}

function buildVratTitle(
  vrat: ReviewedObservance,
  daysAway: number,
  audience: ObservanceNotificationAudience,
) {
  const suffix = daysAway === 0 ? 'Today!' : daysAway === 1 ? 'Tomorrow!' : `In ${daysAway} days`;
  const label = audience === 'female' || /\bvrat\b/i.test(vrat.name) ? vrat.name : `${vrat.name} Vrat`;
  return `${vrat.emoji} ${label} — ${suffix}`;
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
    return NextResponse.json({ error: 'Missing Supabase env vars' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, supabaseGlobalOptions(SUPABASE_CRON_TIMEOUT_MS));
  const { isDryRun, skipDelivery, disabledReason } = getNotificationSafetyState('vrat', request);

  const pipelineMode = getObservancePipelineMode('vrat');
  if (pipelineMode === 'schedule') {
    return NextResponse.json({
      message: 'Pipeline mode is schedule; vrat reminders handled by scheduled dispatcher',
      sent: 0,
      pipelineMode: 'schedule',
    });
  }
  if (pipelineMode === 'disabled') {
    return NextResponse.json({
      message: 'Vrat reminders disabled via pipeline mode',
      sent: 0,
      pipelineMode: 'disabled',
    });
  }

  try {
    const now = new Date();
    const baseUrl = new URL(request.url).origin;
    const previewDays = Math.max(0, Math.min(30, Number(new URL(request.url).searchParams.get('previewDays') ?? 0) || 0));

    // A look at the reference calendar's coming days. It writes to nobody.
    if (isDryRun && previewDays > 0) {
      const { observances, error: observanceError } = await fetchReviewedObservancesForNotifications(supabase, ['vrat']);
      if (observanceError) {
        console.error('[vrat-reminder] reviewed observances query failed:', observanceError);
        return NextResponse.json({ error: `Reviewed vrat source unavailable: ${observanceError.message}` }, { status: 500 });
      }

      // Reject occurrences whose parent multi-day series (e.g. Navratri,
      // Diwali-five-days) is currently incomplete/under_review, so a
      // reviewed-and-published single occurrence never gets notified while a
      // sibling in the same series is missing, disputed, or unreviewed.
      const incompleteSeriesIds = await fetchIncompleteSeriesOccurrenceIds(
        supabase,
        observances.map((o) => o.slug),
        observances.map((o) => o.date),
      );
      const seriesEligibleObservances = incompleteSeriesIds.size === 0
        ? observances
        : observances.filter((o) => !o.id || !incompleteSeriesIds.has(o.id));

      const { general: generalVrats, female: femaleVrats } = splitByAudience(seriesEligibleObservances);
      if (generalVrats.length === 0 && femaleVrats.length === 0) {
        return NextResponse.json({ message: 'No reviewed vrat source rows eligible for reminder', sent: 0 });
      }

      const localDate = getLocalDateIso(now, 'UTC');
      const previewRows: ObservanceNotificationPreview[] = [];

      for (const vrat of generalVrats) {
        const daysAway = isoDateDiff(vrat.date, localDate);
        if (daysAway < 0 || daysAway > previewDays) continue;
        previewRows.push(buildObservancePreviewRow(vrat, 'general', daysAway, localDate));
      }

      for (const vrat of femaleVrats) {
        const daysAway = isoDateDiff(vrat.date, localDate);
        if (daysAway < 0 || daysAway > previewDays) continue;
        previewRows.push(buildObservancePreviewRow(vrat, 'female', daysAway, localDate));
      }

      return NextResponse.json(buildNotificationSafetyResponse('vrat', { isDryRun, isDisabled: false, skipDelivery: true }, {
        wouldSendCount: previewRows.length,
        preview: previewRows.slice(0, 100),
      }));
    }

    const { data: users, error: usersError } = await supabase
      .from('profiles')
      .select(`id, tradition, sampradaya, gender_context, ${MEMBER_PLACE_COLUMNS}, wants_vrat_reminders, notification_quiet_hours_start, notification_quiet_hours_end`)
      .or('tradition.eq.hindu,tradition.is.null');

    if (usersError) {
      return NextResponse.json({ error: usersError.message }, { status: 500 });
    }
    if (!users || users.length === 0) {
      return NextResponse.json({ message: 'No target users found', sent: 0 });
    }

    const eligibleUsers = users.filter((user) => {
      // Vrat reminders have their own preference. Falling back to the festival
      // flag here made the Vrat switch ineffective in the legacy delivery path.
      // Treat an unset/null value as opt-out; the schema default handles existing
      // accounts without silently granting consent on an incomplete row.
      if (user.wants_vrat_reminders !== true) return false;
      return canSendInLocalWindow(
        now,
        resolveTimeZone(user.timezone),
        TARGET_LOCAL_HOUR,
        user.notification_quiet_hours_start ?? null,
        user.notification_quiet_hours_end ?? null,
        TOLERANCE_HOURS,
      );
    });
    // Most hourly runs end here, before anything else is read.
    if (eligibleUsers.length === 0) {
      return NextResponse.json({ message: 'No users in the local reminder window', sent: 0 });
    }

    const methodsOf = await fetchReadingMethods(supabase);

    // Somebody's date is yesterday's or tomorrow's in UTC, and tomorrow is reminded of too.
    const utcToday = now.toISOString().slice(0, 10);
    const memberDays = await fetchMemberObservances(supabase, eligibleUsers, ['vrat'], {
      fromDate: shiftCivilDate(utcToday, -1) ?? utcToday,
      toDate: shiftCivilDate(utcToday, 2) ?? utcToday,
    });
    if (memberDays.error) {
      console.error('[vrat-reminder] reviewed observances query failed:', memberDays.error);
      return NextResponse.json({ error: `Reviewed vrat source unavailable: ${memberDays.error.message}` }, { status: 500 });
    }
    // Members of one town share one array, so each town is prepared once.
    const prepared = new Map<ReviewedObservance[], ReturnType<typeof splitByAudience>>();
    const vratsOf = (user: (typeof eligibleUsers)[number]) => {
      const days = memberDays.of(user);
      const vrats = prepared.get(days) ?? splitByAudience(days);
      prepared.set(days, vrats);
      return vrats;
    };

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
      _push_title: string;
      _push_body: string;
      _push_url: string;
    }> = [];
    const previewRows: ObservanceNotificationPreview[] = [];

    for (const user of eligibleUsers) {
      const tz = resolveTimeZone(user.timezone);
      const localDate = getLocalDateIso(now, tz);
      const { general, female } = vratsOf(user);

      const audienceGroups: Array<{ audience: ObservanceNotificationAudience; vrats: ReviewedObservance[] }> = [
        { audience: 'general', vrats: ownReading(general, methodsOf(user.sampradaya), { onlyIfSure: true }).rows },
      ];

      if (user.gender_context === 'female' || user.gender_context == null) {
        audienceGroups.push({ audience: 'female', vrats: female });
      }

      for (const { audience, vrats } of audienceGroups) {
        for (const vrat of vrats) {
          const daysAway = isoDateDiff(vrat.date, localDate);
          if (daysAway !== 0 && daysAway !== 1) continue;

          const title = buildVratTitle(vrat, daysAway, audience);
          const body = buildVratReminderBody(vrat.name, vrat.description, daysAway, audience);
          const actionPath = buildObservanceActionPath(vrat);

          previewRows.push(buildObservancePreviewRow(vrat, audience, daysAway, localDate));
          notifications.push({
            user_id: user.id,
            title,
            body,
            emoji: vrat.emoji,
            type: 'festival',
            action_url: actionPath,
            notification_key: buildOccurrenceNotificationKey(vrat, audience, daysAway, localDate),
            local_date: localDate,
            sent_timezone: tz,
            _push_title: title,
            _push_body: body,
            _push_url: new URL(actionPath, baseUrl).toString(),
          });
        }
      }
    }

    if (notifications.length === 0) {
      return NextResponse.json({ message: 'No vrat reminders due today', sent: 0 });
    }

    if (isDryRun || skipDelivery) {
      return NextResponse.json(buildNotificationSafetyResponse('vrat', { isDryRun, isDisabled: skipDelivery, skipDelivery, disabledReason }, {
        eligibleCount: eligibleUsers.length,
        skippedCount: users.length - eligibleUsers.length,
        wouldSendCount: notifications.length,
        preview: previewRows.slice(0, 100),
      }));
    }

    let totalInserted = 0;
    const insertedKeys = new Set<string>();
    const notificationIdsByUserAndKey = new Map<string, string>();

    for (let i = 0; i < notifications.length; i += 100) {
      const batch = notifications.slice(i, i + 100);
      const { data: rows, error: insertErr } = await supabase
        .from('notifications')
        .upsert(batch.map((notification) => {
          const { _push_title, _push_body, _push_url, ...row } = notification;
          return row;
        }), { onConflict: 'user_id,notification_key', ignoreDuplicates: true })
        .select('id, user_id, notification_key');

      if (insertErr) {
        console.error('[vrat-reminder] insert error:', insertErr);
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }

      totalInserted += rows?.length ?? 0;
      for (const row of rows ?? []) {
        const insertedKey = `${row.user_id}:${row.notification_key}`;
        insertedKeys.add(insertedKey);
        notificationIdsByUserAndKey.set(insertedKey, row.id);
      }
    }

    const pushGroups = new Map<string, { title: string; body: string; url: string; userIds: string[]; notificationKeysByUserId: Record<string, string>; notificationIdsByUserId: Record<string, string> }>();
    for (const notification of notifications) {
      const key = `${notification._push_title}::${notification._push_body}::${notification._push_url}`;
      if (!pushGroups.has(key)) {
        pushGroups.set(key, { title: notification._push_title, body: notification._push_body, url: notification._push_url, userIds: [], notificationKeysByUserId: {}, notificationIdsByUserId: {} });
      }

      const insertedKey = `${notification.user_id}:${notification.notification_key}`;
      if (!insertedKeys.has(insertedKey)) continue;

      const group = pushGroups.get(key)!;
      group.userIds.push(notification.user_id);
      group.notificationIdsByUserId[notification.user_id] = notificationIdsByUserAndKey.get(insertedKey)!;
      group.notificationKeysByUserId[notification.user_id] = notification.notification_key;
    }

    let totalPushSent = 0;
    for (const group of pushGroups.values()) {
      if (group.userIds.length === 0) continue;
      const result = await sendPushNotification({
        userIds: group.userIds,
        title: group.title,
        body: group.body,
        url: group.url,
        data: { type: 'festival' },
      }, {
        type: 'vrat',
        notificationKeysByUserId: group.notificationKeysByUserId,
        notificationIdsByUserId: group.notificationIdsByUserId,
      });
      totalPushSent += result.sent;
    }

    return NextResponse.json({
      message: 'Vrat reminders sent',
      reminded: totalInserted,
      push_targets: totalPushSent,
      towns_without_dates: memberDays.townsWithoutDates,
    });
  } catch (error) {
    console.error('[vrat-reminder] cron crashed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Cron crashed' },
      { status: 500 }
    );
  }
}

export const GET = withCronTelemetry('/api/cron/vrat-reminder', handleGET, { record: 'slow_or_failed' });
