import { getObservancePipelineMode } from '@/lib/observance-pipeline-mode';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushNotification } from '@/lib/push-server';
import { buildNotificationSafetyResponse, getNotificationSafetyState } from '@/lib/notification-safety';
import { canSendInLocalWindow, getLocalDateIso, resolveTimeZone } from '@/lib/sacred-time';
import { OCCURRENCE_BACKED_TITHI_INDICES } from '@/lib/observance-notification-source';
import { getPanchangTimes, isInWindow } from '@/lib/panchang';
import { unscheduledTithiReminder } from '@/lib/tithi-day-names';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { SUPABASE_CRON_TIMEOUT_MS, supabaseGlobalOptions } from '@/lib/supabase-timeouts';

// ─── Tithi Reminder Cron ──────────────────────────────────────────────────────
// Schedule: 2 AM UTC + 8 AM UTC daily (catches 7 AM IST and ~9 AM for Europe).
// For each user, computes today's tithi from the Panchang engine using their
// saved coordinates. When today is a special observance (Ekadashi, Purnima,
// Amavasya, Pradosh, Chaturthi, Shivaratri), sends a tradition-aware reminder.
// Skips users not in their local morning window or currently in Rahu Kalam.

const TARGET_LOCAL_HOUR = 8; // ~8 AM local — after sunrise, before the day gets busy

async function handleGET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  }
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl    = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY' },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, supabaseGlobalOptions(SUPABASE_CRON_TIMEOUT_MS));
  const { isDryRun, skipDelivery, disabledReason } = getNotificationSafetyState('tithi', request);

  const pipelineMode = getObservancePipelineMode('tithi');
  if (pipelineMode === 'schedule') {
    return NextResponse.json({
      message: 'Pipeline mode is schedule; tithi reminders handled by scheduled dispatcher',
      sent: 0,
      pipelineMode: 'schedule',
    });
  }
  if (pipelineMode === 'disabled') {
    return NextResponse.json({
      message: 'Tithi reminders disabled via pipeline mode',
      sent: 0,
      pipelineMode: 'disabled',
    });
  }

  try {
    const baseUrl    = new URL(request.url).origin;
    const actionPath = '/panchang';
    const actionUrl  = new URL(actionPath, baseUrl).toString();
    const now        = new Date();

    let { data: users, error: usersError } = await supabase
      .from('profiles')
      .select('id, tradition, timezone, latitude, longitude, wants_festival_reminders, wants_tithi_reminders, notification_quiet_hours_start, notification_quiet_hours_end');

    if (usersError && (usersError as any).code === '42703') {
      const fallbackRes = await supabase
        .from('profiles')
        .select('id, tradition, timezone, latitude, longitude, wants_festival_reminders, notification_quiet_hours_start, notification_quiet_hours_end');
      users = (fallbackRes.data ?? []).map((user) => ({
        ...user,
        wants_tithi_reminders: user.wants_festival_reminders,
      }));
      usersError = fallbackRes.error;
    }

    if (usersError) {
      console.error('Tithi cron users query failed:', usersError);
      return NextResponse.json({ error: `Profiles query failed: ${usersError.message}` }, { status: 500 });
    }

    if (!users || users.length === 0) {
      return NextResponse.json({ message: 'No users', sent: 0 });
    }

    // ── Filter: morning window + opt-in ─────────────────────────────────────
    const windowUsers = users.filter((user) => {
      if ((user as any).wants_tithi_reminders !== true) return false;
      const tz = resolveTimeZone((user as any).timezone);
      return canSendInLocalWindow(
        now, tz, TARGET_LOCAL_HOUR,
        (user as any).notification_quiet_hours_start ?? null,
        (user as any).notification_quiet_hours_end   ?? null,
        2,
      );
    });

    if (windowUsers.length === 0) {
      return NextResponse.json({ message: 'No users in morning window', sent: 0 });
    }

    // ── Build per-user tithi notifications ───────────────────────────────────
    const notifications: Array<{
      user_id:          string;
      title:            string;
      body:             string;
      emoji:            string;
      type:             'festival';
      action_url:       string;
      notification_key: string;
      local_date:       string;
      sent_timezone:    string;
    }> = [];

    for (const user of windowUsers) {
      const tz        = resolveTimeZone((user as any).timezone);
      const localDate = getLocalDateIso(now, tz);
      const tradition = (user as any).tradition ?? 'hindu';
      const lat       = (user as any).latitude  as number | null;
      const lon       = (user as any).longitude as number | null;

      let times;
      try {
        times = getPanchangTimes(now, lat, lon, tz);
      } catch {
        continue; // skip user if panchang calculation fails
      }

      // Ekadashi/Pradosh/Purnima/Amavasya/Chaturthi are now sent from the
      // reviewed observance_occurrences-backed vrat cron. Do not emit them here:
      // tithi:* and observance:* keys cannot dedupe each other.
      if (OCCURRENCE_BACKED_TITHI_INDICES.has(times.tithiIndex)) continue;

      // Only a day the calendar does not date may be named from the tithi. With Masik Shivaratri no
      // longer named from the morning's tithi, nothing passes both checks until such a day is added.
      const reminder = unscheduledTithiReminder(times.tithiIndex, tradition);
      if (!reminder) continue;

      // Skip if user is in their Rahu Kalam right now
      if (isInWindow(now, times.rahuKaalStart, times.rahuKaalEnd, 0)) continue;

      notifications.push({
        user_id:          user.id,
        title:            reminder.title,
        body:             reminder.body,
        emoji:            reminder.emoji,
        type:             'festival',
        action_url:       actionPath,
        notification_key: `tithi:${times.tithiIndex}:${localDate}`,
        local_date:       localDate,
        sent_timezone:    tz,
      });
    }

    if (notifications.length === 0) {
      return NextResponse.json({ message: 'No special tithis today for users in window', sent: 0 });
    }

    if (isDryRun || skipDelivery) {
      return NextResponse.json(buildNotificationSafetyResponse('tithi', { isDryRun, isDisabled: skipDelivery, skipDelivery, disabledReason }, {
        eligibleCount: windowUsers.length,
        skippedCount: users.length - windowUsers.length,
        wouldSendCount: notifications.length,
      }));
    }

    // ── Insert + dedup ───────────────────────────────────────────────────────
    let totalInserted    = 0;
    const insertedRows_all: { id: string; user_id: string; title: string; body: string; notification_key: string }[] = [];

    for (let i = 0; i < notifications.length; i += 100) {
      const batch = notifications.slice(i, i + 100);
      const { data: insertedRows, error: insertError } = await supabase
        .from('notifications')
        .upsert(batch, { onConflict: 'user_id,notification_key', ignoreDuplicates: true })
        .select('id, user_id, notification_key, title, body');

      if (insertError) {
        console.error('Tithi cron insert failed:', insertError);
        return NextResponse.json({ error: `Notification insert failed: ${insertError.message}` }, { status: 500 });
      }

      totalInserted += insertedRows?.length ?? 0;
      insertedRows_all.push(...(insertedRows ?? []));
    }

    // ── Push — group by title/body so we batch identical messages ──
    const pushBuckets = new Map<string, { title: string; body: string; userIds: string[]; notificationKeysByUserId: Record<string, string>; notificationIdsByUserId: Record<string, string> }>();
    for (const row of insertedRows_all) {
      const key = `${row.title}::${row.body}`;
      if (!pushBuckets.has(key)) pushBuckets.set(key, { title: row.title, body: row.body, userIds: [], notificationKeysByUserId: {}, notificationIdsByUserId: {} });
      const bucket = pushBuckets.get(key)!;
      bucket.userIds.push(row.user_id);
      bucket.notificationIdsByUserId[row.user_id] = row.id;
      bucket.notificationKeysByUserId[row.user_id] = row.notification_key;
    }

    let totalPushTargets = 0;
    for (const { title, body, userIds, notificationKeysByUserId, notificationIdsByUserId } of pushBuckets.values()) {
      const pushResult = await sendPushNotification({ userIds, title, body, url: actionUrl, data: { type: 'tithi' } }, { 
        type: 'tithi',
        notificationKeysByUserId,
        notificationIdsByUserId,
      });
      totalPushTargets += pushResult.sent;
    }

    return NextResponse.json({
      message:      'Tithi reminders sent',
      candidates:   windowUsers.length,
      inserted:     totalInserted,
      push_targets: totalPushTargets,
    });
  } catch (error) {
    console.error('Tithi cron crashed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Tithi cron crashed' },
      { status: 500 }
    );
  }
}

export const GET = withCronTelemetry('/api/cron/tithi-reminder', handleGET);
