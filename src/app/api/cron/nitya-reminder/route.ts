import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushNotification } from '@/lib/push-server';
import { buildNotificationSafetyResponse, getNotificationSafetyState } from '@/lib/notification-safety';
import { canSendInLocalWindow, getLocalDateIso, resolveTimeZone } from '@/lib/sacred-time';
import { getPanchangTimes, isInWindow } from '@/lib/panchang';
import { unscheduledTithiReminder } from '@/lib/tithi-day-names';
import { getAshramaNudgeSuffix, type LifeStage } from '@/lib/ashrama';
import { getRoutinePipelineMode } from '@/lib/notification-candidate-pipeline-mode';
import { produceMorningNityaCandidate } from '@/lib/nitya-candidate-producer';
import type { NotificationCandidateInsert } from '@/types/database';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { SUPABASE_CRON_TIMEOUT_MS, supabaseGlobalOptions } from '@/lib/supabase-timeouts';

// ─── Nitya Karma Morning Reminder Cron ───────────────────────────────────────
// Schedule: runs twice daily — 10:30 PM UTC (≈ 4 AM IST) and 6 AM UTC.
// Engine-aware:
//   • Uses getPanchangTimes() to check actual Brahma Muhurta for each user's
//     coordinates — users whose Brahma Muhurta window has passed already today
//     are skipped (they'll get it on the next cron run instead).
//   • Skips users currently in their Rahu Kalam window.
//   • Enriches notification copy with today's tithi (Ekadashi, Purnima, etc.).
// Finds users who have NOT started their morning sequence today (zero steps done).

const TARGET_LOCAL_HOUR   = 5;          // ~5 AM in user's local timezone
const RAHU_TOLERANCE_MS   = 5 * 60_000; // 5-min grace on Rahu window edges
const BRAHMA_TOLERANCE_MS = 60 * 60_000; // ±60 min around Brahma Muhurta window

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
  // Pipeline Mode check: legacy | candidate | disabled
  const pipelineMode = getRoutinePipelineMode('nitya');
  if (pipelineMode === 'disabled') {
    return NextResponse.json({
      ok: true,
      skipped: true,
      pipeline_mode: 'disabled',
      reason: 'nitya_reminders_disabled_by_policy',
    });
  }

  const { isDryRun, skipDelivery, disabledReason } = getNotificationSafetyState('nitya', request);

  try {
    const baseUrl    = new URL(request.url).origin;
    const actionPath = '/nitya-karma';
    const actionUrl  = new URL(actionPath, baseUrl).toString();
    const now        = new Date();

    // Fetch users — now also select lat/lon for Panchang engine
    const { data: users, error: usersError } = await supabase
      .from('profiles')
      .select('id, full_name, tradition, life_stage, gender_context, timezone, latitude, longitude, wants_nitya_reminders, notification_quiet_hours_start, notification_quiet_hours_end');

    if (usersError) {
      console.error('Nitya cron users query failed:', usersError);
      return NextResponse.json({ error: `Profiles query failed: ${usersError.message}` }, { status: 500 });
    }

    if (!users || users.length === 0) {
      return NextResponse.json({ message: 'No users', sent: 0 });
    }

    // ── Step 1: Timezone window filter (coarse — keeps cron fast) ────────────
    const windowUsers = users.filter((user) => {
      if ((user as any).wants_nitya_reminders !== true) return false;
      const tz = resolveTimeZone((user as any).timezone);
      return canSendInLocalWindow(
        now, tz, TARGET_LOCAL_HOUR,
        (user as any).notification_quiet_hours_start ?? null,
        (user as any).notification_quiet_hours_end   ?? null,
        2, // ±2h tolerance so both cron runs cover the globe
      );
    });

    if (windowUsers.length === 0) {
      return NextResponse.json({ message: 'No users in morning window', sent: 0 });
    }

    // ── Step 2: Panchang engine filter — per-user Brahma Muhurta + Rahu ──────
    const eligibleUsers = windowUsers.filter((user) => {
      const lat = (user as any).latitude  as number | null;
      const lon = (user as any).longitude as number | null;
      try {
        const times = getPanchangTimes(now, lat, lon, resolveTimeZone((user as any).timezone));
        // Skip if we're outside the expanded Brahma Muhurta window
        if (!isInWindow(now, times.brahmaMuhurtaStart, times.brahmaMuhurtaEnd, BRAHMA_TOLERANCE_MS)) {
          return false;
        }
        // Skip if currently in Rahu Kalam (inauspicious — don't send a sadhana prompt then)
        if (isInWindow(now, times.rahuKaalStart, times.rahuKaalEnd, RAHU_TOLERANCE_MS)) {
          return false;
        }
        return true;
      } catch {
        // If panchang calc fails for any reason, fall back to timezone filter only
        return true;
      }
    });

    if (eligibleUsers.length === 0) {
      return NextResponse.json({ message: 'No users in Brahma Muhurta window', sent: 0 });
    }

    // ── Step 3: Find users who haven't started any steps today ───────────────
    const eligibleIds  = eligibleUsers.map(u => u.id);
    const localDates   = new Map<string, string>();
    for (const user of eligibleUsers) {
      const tz = resolveTimeZone((user as any).timezone);
      localDates.set(user.id, getLocalDateIso(now, tz));
    }

    const uniqueDates = [...new Set(localDates.values())];
    const { data: logRows } = await supabase
      .from('nitya_karma_log')
      .select('user_id, log_date')
      .in('user_id', eligibleIds)
      .in('log_date', uniqueDates);

    const startedUserIds = new Set(
      (logRows ?? [])
        .map((r: { user_id: string; log_date: string }) =>
          r.log_date === localDates.get(r.user_id) ? r.user_id : null
        )
        .filter(Boolean)
    );

    const unstartedUsers = eligibleUsers.filter(u => !startedUserIds.has(u.id));
    if (unstartedUsers.length === 0) {
      return NextResponse.json({ message: 'All morning-window users have already started', sent: 0 });
    }

    // ─── CANDIDATE PIPELINE PATH ─────────────────────────────────────────────
    if (pipelineMode === 'candidate') {
      const candidateRowsToInsert: NotificationCandidateInsert[] = [];

      for (const u of unstartedUsers) {
        const tz = resolveTimeZone((u as any).timezone);
        const localDate = getLocalDateIso(now, tz);

        const candidate = produceMorningNityaCandidate(
          {
            id: u.id,
            full_name: (u as any).full_name,
            tradition: (u as any).tradition,
            life_stage: (u as any).life_stage,
            gender_context: (u as any).gender_context,
            timezone: tz,
            latitude: (u as any).latitude,
            longitude: (u as any).longitude,
            notification_quiet_hours_start: (u as any).notification_quiet_hours_start,
            notification_quiet_hours_end: (u as any).notification_quiet_hours_end,
            wants_nitya_reminders: (u as any).wants_nitya_reminders,
          },
          localDate,
          {
            now,
            skipPanchangCheck: true, // Already verified in step 2 above
          }
        );

        if (candidate) {
          candidateRowsToInsert.push(candidate);
        }
      }

      let totalCandidates = 0;
      for (let i = 0; i < candidateRowsToInsert.length; i += 100) {
        const batch = candidateRowsToInsert.slice(i, i + 100);
        const { data: upserted, error: upsertErr } = await supabase
          .from('notification_candidates')
          .upsert(batch, {
            onConflict: 'user_id,event_type,event_id,event_instance,local_date,audience_variant',
            ignoreDuplicates: true,
          })
          .select('id');

        if (upsertErr) {
          console.error('[nitya-reminder/candidate] Candidate upsert error:', upsertErr.message);
          return NextResponse.json({ error: upsertErr.message }, { status: 500 });
        }
        totalCandidates += upserted?.length ?? 0;
      }

      return NextResponse.json({
        ok: true,
        pipeline_mode: 'candidate',
        message: 'Nitya morning candidates produced successfully',
        eligible: eligibleUsers.length,
        unstarted: unstartedUsers.length,
        candidates_produced: candidateRowsToInsert.length,
        candidates_inserted: totalCandidates,
      });
    }

    // ─── LEGACY PIPELINE PATH ────────────────────────────────────────────────
    // ── Step 4: Build engine-enriched, tradition-aware notifications ──────────
    const TRADITION_NUDGE: Record<string, { title: string; body: string }> = {
      hindu:    { title: '🌅 Brahma Muhurta — Your Sadhana Path Awaits', body: 'Suprabhat! Your personalised morning sequence is ready. Begin with snana and let the day unfold in dharma.' },
      sikh:     { title: '☬ Amrit Vela — Your Nitnem Awaits',            body: 'Sat Sri Akal! The ambrosial hour is here. Your personalised Nitnem brings Waheguru\'s grace.' },
      buddhist: { title: '☸️ Your Morning Practice Awaits',               body: 'May this dawn bring clarity. Your personalised sitting practice is ready — begin before the day takes hold.' },
      jain:     { title: '🤲 Your Morning Pratikraman Awaits',            body: 'Jai Jinendra! The dawn hour is auspicious. Your personalised Samayika and Navkar sequence is ready.' },
    };

    const notifications = unstartedUsers.map((u) => {
      const tz        = resolveTimeZone((u as any).timezone);
      const localDate = getLocalDateIso(now, resolveTimeZone((u as any).timezone));
      const tradition  = (u as any).tradition  ?? 'hindu';
      const lifeStage     = (u as any).life_stage    as LifeStage    | null;
      const genderContext = (u as any).gender_context as 'female' | 'general' | null;
      const nudge         = TRADITION_NUDGE[tradition] ?? TRADITION_NUDGE.hindu;

      // Enrich body with today's tithi from the Panchang engine
      let tithiSuffix = '';
      try {
        const lat   = (u as any).latitude  as number | null;
        const lon   = (u as any).longitude as number | null;
        const times = getPanchangTimes(now, lat, lon, tz);
        const tithiReminder = unscheduledTithiReminder(times.tithiIndex, tradition);
        if (tithiReminder) {
          tithiSuffix = ` Today is ${times.tithi} — ${tithiReminder.body}`;
        } else {
          tithiSuffix = ` Today's nakshatra is ${times.nakshatra}.`;
        }
      } catch { /* panchang enrichment is best-effort */ }

      // Ashrama-aware suffix — stage + gender-context personalised
      const ashramaSuffix = getAshramaNudgeSuffix(lifeStage, genderContext);

      return {
        user_id:          u.id,
        title:            nudge.title,
        body:             nudge.body + tithiSuffix + ashramaSuffix,
        emoji:            '🌅',
        type:             'nitya' as const,
        action_url:       actionPath,
        notification_key: `nitya:morning:${localDate}`,
        local_date:       localDate,
        sent_timezone:    resolveTimeZone((u as any).timezone),
      };
    });

    if (isDryRun || skipDelivery) {
      return NextResponse.json(buildNotificationSafetyResponse('nitya', { isDryRun, isDisabled: skipDelivery, skipDelivery, disabledReason }, {
        eligibleCount: eligibleUsers.length,
        skippedCount: eligibleUsers.length - unstartedUsers.length,
        wouldSendCount: notifications.length,
      }));
    }

    // ── Step 5: Insert + deduplicate ─────────────────────────────────────────
    let totalInserted    = 0;
    const insertedUserIds: string[] = [];
    const notificationIdsByUserId: Record<string, string> = {};
    const notificationKeysByUserId: Record<string, string> = {};

    for (let i = 0; i < notifications.length; i += 100) {
      const batch = notifications.slice(i, i + 100);
      const { data: insertedRows, error: insertError } = await supabase
        .from('notifications')
        .upsert(batch, { onConflict: 'user_id,notification_key', ignoreDuplicates: true })
        .select('id, user_id, notification_key');

      if (insertError) {
        console.error('Nitya cron insert failed:', insertError);
        return NextResponse.json({ error: `Notification insert failed: ${insertError.message}` }, { status: 500 });
      }

      totalInserted += insertedRows?.length ?? 0;
      for (const row of insertedRows ?? []) {
        insertedUserIds.push(row.user_id);
        notificationIdsByUserId[row.user_id] = row.id;
        notificationKeysByUserId[row.user_id] = row.notification_key;
      }
    }

    // ── Step 6: Push — grouped by tradition ────────────────────────
    const byTradition = new Map<string, { userIds: string[]; nudge: { title: string; body: string }; notificationKeysByUserId: Record<string, string>; notificationIdsByUserId: Record<string, string> }>();
    for (const u of unstartedUsers) {
      if (!insertedUserIds.includes(u.id)) continue;
      const t     = (u as any).tradition ?? 'hindu';
      const nudge = TRADITION_NUDGE[t] ?? TRADITION_NUDGE.hindu;
      if (!byTradition.has(t)) byTradition.set(t, { userIds: [], nudge, notificationKeysByUserId: {}, notificationIdsByUserId: {} });
      const group = byTradition.get(t)!;
      group.userIds.push(u.id);
      group.notificationIdsByUserId[u.id] = notificationIdsByUserId[u.id];
      group.notificationKeysByUserId[u.id] = notificationKeysByUserId[u.id];
    }

    let totalPushTargets = 0;
    for (const { userIds, nudge, notificationKeysByUserId, notificationIdsByUserId } of byTradition.values()) {
      const pushResult = await sendPushNotification({
        userIds,
        title: nudge.title,
        body:  nudge.body,
        url:   actionUrl,
        data:  { type: 'nitya' },
      }, { 
        type: 'nitya',
        notificationKeysByUserId,
        notificationIdsByUserId,
      });
      totalPushTargets += pushResult.sent;
    }

    return NextResponse.json({
      message:      'Nitya karma reminders sent',
      eligible:     eligibleUsers.length,
      unstarted:    unstartedUsers.length,
      inserted:     totalInserted,
      push_targets: totalPushTargets,
    });
  } catch (error) {
    console.error('Nitya cron crashed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Nitya cron crashed' },
      { status: 500 }
    );
  }
}

export const GET = withCronTelemetry('/api/cron/nitya-reminder', handleGET);
