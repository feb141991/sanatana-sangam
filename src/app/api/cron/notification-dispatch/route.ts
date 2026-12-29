import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendPushNotification } from "@/lib/push-server";
import { getCompletedJapaUserIds } from "@/lib/japa-candidate-producer";
import { SANSKARA_HANDOVER_NOTICES } from "@/lib/sanskara-handover-candidate";
import { recordNotificationDispatchBatch, type NotificationDispatchEventPayload } from "@/lib/notification-dispatch-audit";
import { emitEvent, emitError } from "@/lib/monitoring/events";
import { getLocalDateIso, localSpiritualDate, resolveTimeZone } from "@/lib/sacred-time";
import {
  getNotificationPreferenceSkipReason,
  getQuietHoursSkipReason,
  getPushPayloadType,
  getScheduledNotificationActionPath,
} from "@/lib/notification-delivery-policy";
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { SUPABASE_CRON_TIMEOUT_MS, supabaseGlobalOptions } from '@/lib/supabase-timeouts';

// ─── Notification Dispatcher Cron ───────────────────────────────────────────
// Schedule: every 10 minutes, triggered by a Supabase pg_cron job (via
// pg_net -> net.http_post), NOT a Vercel cron -- Vercel's Hobby plan caps
// cron jobs at once per day, which this dispatcher's timing precision (quiet
// hours re-checked at delivery time) genuinely needs sub-daily. See
// supabase/migrations/20260825_schedule_notification_dispatch_pg_cron.sql.
//
// Atomically claims due rows across all scheduled notification types from
// `notification_schedule` with a 15-minute lease and crash recovery:
//   - status = 'pending' AND send_at <= NOW() AND send_at > NOW() - 2 hours
//   OR
//   - status = 'sending' AND claimed_at <= NOW() - 15 minutes (stuck lease recovery)
//
// Delivery ordering:
//   1. Re-verifies live user eligibility (active account, not in quiet hours right now).
//   2. Persists in-app bell notification record IDEMPOTENTLY first (onConflict: user_id,notification_key).
//   3. Dispatches push notification.
//   4. Updates row status to 'sent'.
//   5. Purges records older than 90 days (hourly check).

const BATCH_LIMIT = 200;

async function handleGET(request: Request) {
  const startTime = Date.now();
  const cronSecret = process.env.CRON_SECRET;
  const dispatchSecret = process.env.INTERNAL_DISPATCH_SECRET;
  if (!cronSecret && !dispatchSecret) {
    return NextResponse.json({ error: "No dispatch secret is configured" }, { status: 500 });
  }

  const authHeader = request.headers.get("authorization");
  const authorized =
    (!!cronSecret && authHeader === "Bearer " + cronSecret) ||
    (!!dispatchSecret && authHeader === "Bearer " + dispatchSecret);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl    = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: "Missing Supabase env vars" }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, supabaseGlobalOptions(SUPABASE_CRON_TIMEOUT_MS));
  const now      = new Date();
  const nowIso   = now.toISOString();
  const twoHoursAgoIso = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const fifteenMinutesAgoIso = new Date(now.getTime() - 15 * 60 * 1000).toISOString();

  try {
    // ── 1. Atomically claim due rows (with lease recovery) ─────────────────────
    let claimedRows: any[] = [];

    // Try PostgreSQL RPC first (FOR UPDATE SKIP LOCKED with p_notification_type = NULL)
    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "claim_due_scheduled_notifications",
      {
        p_notification_type: null,
        p_batch_limit: BATCH_LIMIT,
      }
    );

    if (!rpcError && Array.isArray(rpcRows)) {
      claimedRows = rpcRows;
    } else {
      // Fallback: direct atomic update in JS/PostgREST
      // First, expire pending rows older than 2-hour grace window
      await supabase
        .from("notification_schedule")
        .update({ status: "failed", error: "expired_grace_window" })
        .eq("status", "pending")
        .lte("send_at", twoHoursAgoIso);

      // Claim pending rows within grace window OR stuck sending rows older than 15 mins
      const { data: pendingRows } = await supabase
        .from("notification_schedule")
        .select("*")
        .or("and(status.eq.pending,send_at.lte." + nowIso + ",send_at.gt." + twoHoursAgoIso + "),and(status.eq.sending,claimed_at.lte." + fifteenMinutesAgoIso + ")")
        .order("send_at", { ascending: true })
        .limit(BATCH_LIMIT);

      if (pendingRows && pendingRows.length > 0) {
        const ids = pendingRows.map((r: any) => r.id);
        const { data: lockedRows } = await supabase
          .from("notification_schedule")
          .update({ status: "sending", claimed_at: nowIso })
          .in("id", ids)
          .select("*");

        claimedRows = lockedRows ?? [];
      }
    }

    // ── 2. Run 90-day retention cleanup (once per hour, minute < 10) ────────────
    if (now.getUTCMinutes() < 10) {
      const { error: rpcCleanErr } = await supabase.rpc("cleanup_old_scheduled_notifications", {
        p_days_old: 90,
      });

      if (rpcCleanErr) {
        const ninetyDaysAgoIso = new Date(now.getTime() - 90 * 86_400_000).toISOString();
        await supabase
          .from("notification_schedule")
          .delete()
          .in("status", ["sent", "failed", "skipped", "cancelled"])
          .lt("created_at", ninetyDaysAgoIso);
      }
    }

    if (!claimedRows || claimedRows.length === 0) {
      return NextResponse.json({ message: "No due notifications to dispatch", processed: 0 });
    }

    // ── 3. Re-verify user eligibility at dispatch time ─────────────────────────
    const userIds = Array.from(new Set(claimedRows.map((r) => r.user_id)));
    const profileColumns = "id, timezone, notification_quiet_hours_start, notification_quiet_hours_end, is_deleting, wants_family_notifications, wants_family_remembrance_reminders, wants_festival_reminders, wants_vrat_reminders, wants_tithi_reminders, wants_sankalpa_midpoint_reminders, japa_reminder_enabled, quiz_reminder_enabled, wants_shloka_reminders, wants_nitya_reminders, last_shloka_date";
    const coverageColumns = "wants_sattvic_reminders, wants_mood_reminders, wants_evening_reminder, wants_madhyahn_reminder, dharm_veer_reminder_enabled, wants_sanskara_reminders";
    let { data: profiles, error: profileErr } = await supabase
      .from("profiles")
      .select(`${profileColumns}, wants_brahma_muhurta_reminders, ${coverageColumns}`)
      .in("id", userIds);

    // Before the coverage migration exists, preserve all older delivery
    // paths but suppress categories whose current consent cannot be read.
    if (profileErr && profileErr.code === "42703") {
      const legacyCoverage = await supabase.from("profiles")
        .select(`${profileColumns}, wants_brahma_muhurta_reminders`)
        .in("id", userIds);
      profileErr = legacyCoverage.error;
      profiles = (legacyCoverage.data ?? []).map((profile) => ({
        ...profile,
        wants_sattvic_reminders: false,
        wants_mood_reminders: false,
        wants_evening_reminder: false,
        wants_madhyahn_reminder: false,
        dharm_veer_reminder_enabled: false,
        wants_sanskara_reminders: false,
      }));
    }

    // Before the Brahma Muhurta opt-in migration is applied, read everything
    // else; the missing flag leaves Brahma Muhurta rows failing closed.
    if (profileErr && (profileErr as any).code === "42703") {
      const withoutBrahmaRes = await supabase
        .from("profiles")
        .select(profileColumns)
        .in("id", userIds);
      profiles = (withoutBrahmaRes.data ?? []).map((p: any) => ({
        ...p,
        wants_brahma_muhurta_reminders: false,
        wants_sattvic_reminders: false,
        wants_mood_reminders: false,
        wants_evening_reminder: false,
        wants_madhyahn_reminder: false,
        dharm_veer_reminder_enabled: false,
        wants_sanskara_reminders: false,
      })) as typeof profiles;
      profileErr = withoutBrahmaRes.error;
    }

    if (profileErr && (profileErr as any).code === "42703") {
      const fallbackRes = await supabase
        .from("profiles")
        .select("id, timezone, notification_quiet_hours_start, notification_quiet_hours_end, is_deleting, wants_family_notifications, wants_festival_reminders, japa_reminder_enabled, quiz_reminder_enabled, wants_shloka_reminders, wants_nitya_reminders, last_shloka_date")
        .in("id", userIds);
      profiles = (fallbackRes.data ?? []).map((p: any) => ({
        ...p,
        wants_vrat_reminders: p.wants_festival_reminders,
        wants_tithi_reminders: p.wants_festival_reminders,
        wants_sattvic_reminders: false,
        wants_mood_reminders: false,
        wants_evening_reminder: false,
        wants_madhyahn_reminder: false,
        dharm_veer_reminder_enabled: false,
        wants_sanskara_reminders: false,
      }));
      profileErr = fallbackRes.error;
    }

    if (profileErr) {
      console.error("[notification-dispatch] Profile lookup error:", profileErr);
      const { error: requeueError } = await supabase
        .from("notification_schedule")
        .update({ status: "pending", claimed_at: null, error: "profile_lookup_retry" })
        .in("id", claimedRows.map((row) => row.id))
        .eq("status", "sending");
      if (requeueError) {
        console.error("[notification-dispatch] Could not requeue after profile lookup failure:", requeueError.message);
      }
      return NextResponse.json(
        { error: "Could not verify notification eligibility; delivery will retry" },
        { status: 503 }
      );
    }

    const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));

    // The family birthdays and anniversaries switch is read on its own, only when such a reminder is waiting: its
    // column does not exist until migration 20261224160000 is applied, and that must not disturb any other check.
    // A missing column leaves those rows failing closed; any other read error retries them, like the read above.
    const occasionRows = claimedRows.filter((row) => row.notification_type === "family_occasion");
    if (occasionRows.length > 0) {
      const { data: optIns, error: optInError } = await supabase
        .from("profiles")
        .select("id, wants_family_occasion_reminders")
        .in("id", Array.from(new Set(occasionRows.map((row) => row.user_id))));
      if (optInError && optInError.code !== "42703") {
        console.error("[notification-dispatch] Family occasion opt-in lookup error:", optInError.message);
        const { error: requeueError } = await supabase
          .from("notification_schedule")
          .update({ status: "pending", claimed_at: null, error: "profile_lookup_retry" })
          .in("id", claimedRows.map((row) => row.id))
          .eq("status", "sending");
        if (requeueError) {
          console.error("[notification-dispatch] Could not requeue after opt-in lookup failure:", requeueError.message);
        }
        return NextResponse.json(
          { error: "Could not verify notification eligibility; delivery will retry" },
          { status: 503 }
        );
      }
      for (const optIn of optIns ?? []) {
        const profile = profileMap.get(optIn.id);
        if (profile) profile.wants_family_occasion_reminders = optIn.wants_family_occasion_reminders;
      }
    }

    const eligibleRows: any[] = [];
    const skippedRows: Array<{ id: string; reason: string }> = [];
    const dispatchAuditEvents: NotificationDispatchEventPayload[] = [];

    // A Japa candidate can be scheduled hours before its preferred local
    // reminder time. Recheck completion at delivery so practice logged after
    // candidate generation suppresses the stale reminder.
    const japaRows = claimedRows.filter((row) => row.notification_type === 'japa');
    const japaRowsByDate = new Map<string, typeof japaRows>();
    const japaMissingDateIds = new Set<string>();
    for (const row of japaRows) {
      const metadata = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? row.metadata as Record<string, unknown>
        : {};
      const timezone = resolveTimeZone(
        typeof metadata.timezone === 'string'
          ? metadata.timezone
          : profileMap.get(row.user_id)?.timezone
      );
      const sendAt = typeof row.send_at === 'string' ? new Date(row.send_at) : null;
      const completionDate = typeof metadata.completion_date === 'string'
        ? metadata.completion_date
        : sendAt && !Number.isNaN(sendAt.getTime())
          ? localSpiritualDate(timezone, 4, sendAt)
          : typeof metadata.local_date === 'string'
            ? metadata.local_date
            : null;
      if (!completionDate) {
        japaMissingDateIds.add(row.id);
        continue;
      }
      const group = japaRowsByDate.get(completionDate) ?? [];
      group.push(row);
      japaRowsByDate.set(completionDate, group);
    }

    const completedJapaIds = new Set<string>();
    try {
      for (const [localDate, rows] of japaRowsByDate) {
        const completedUsers = await getCompletedJapaUserIds(
          supabase,
          Array.from(new Set(rows.map((row) => row.user_id))),
          localDate
        );
        for (const row of rows) {
          if (completedUsers.has(row.user_id)) completedJapaIds.add(row.id);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'completion_lookup_failed';
      console.error('[notification-dispatch] Japa completion lookup failed; requeuing claimed batch:', message);
      const { error: requeueError } = await supabase
        .from('notification_schedule')
        .update({ status: 'pending', claimed_at: null, error: 'japa_completion_lookup_retry' })
        .in('id', claimedRows.map((row) => row.id))
        .eq('status', 'sending');
      if (requeueError) {
        console.error('[notification-dispatch] Could not requeue after Japa completion lookup failure:', requeueError.message);
      }
      return NextResponse.json({ error: 'Could not verify Japa completion; delivery will retry' }, { status: 503 });
    }

    // Shloka candidates are generated before they are due (a day ahead, for the
    // user's morning slot). Recheck their read state at delivery so a user who
    // opens the daily text after candidate generation does not receive a stale
    // reminder.
    const shlokaRows = claimedRows.filter((row) => row.notification_type === 'shloka');
    const shlokaMissingDateIds = new Set<string>();
    const completedShlokaIds = new Set<string>();
    for (const row of shlokaRows) {
      const metadata = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? row.metadata as Record<string, unknown>
        : {};
      const timezone = resolveTimeZone(
        typeof metadata.timezone === 'string'
          ? metadata.timezone
          : profileMap.get(row.user_id)?.timezone
      );
      const scheduledAt = typeof row.send_at === 'string' ? new Date(row.send_at) : null;
      const localDate = typeof metadata.local_date === 'string'
        ? metadata.local_date
        : scheduledAt && !Number.isNaN(scheduledAt.getTime())
          ? getLocalDateIso(scheduledAt, timezone)
          : null;
      if (!localDate) {
        shlokaMissingDateIds.add(row.id);
      } else if (profileMap.get(row.user_id)?.last_shloka_date === localDate) {
        completedShlokaIds.add(row.id);
      }
    }

    // Quiz reminders are generated in the morning and, if unfinished, at
    // 18:00 local time. Recheck the authoritative response table immediately
    // before delivery so a quiz completed after scheduling suppresses a stale
    // push. Unknown completion state fails closed.
    const quizRows = claimedRows.filter((row) => row.notification_type === 'quiz');
    const quizMissingDateIds = new Set<string>();
    const quizRowsByDate = new Map<string, typeof quizRows>();
    for (const row of quizRows) {
      const metadata = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? row.metadata as Record<string, unknown>
        : {};
      const timezone = resolveTimeZone(
        typeof metadata.timezone === 'string'
          ? metadata.timezone
          : profileMap.get(row.user_id)?.timezone
      );
      const scheduledAt = typeof row.send_at === 'string' ? new Date(row.send_at) : null;
      const localDate = typeof metadata.local_date === 'string'
        ? metadata.local_date
        : scheduledAt && !Number.isNaN(scheduledAt.getTime())
          ? getLocalDateIso(scheduledAt, timezone)
          : null;
      if (!localDate) {
        quizMissingDateIds.add(row.id);
        continue;
      }
      const group = quizRowsByDate.get(localDate) ?? [];
      group.push(row);
      quizRowsByDate.set(localDate, group);
    }

    const completedQuizIds = new Set<string>();
    try {
      for (const [localDate, rows] of quizRowsByDate) {
        const rowUserIds = Array.from(new Set(rows.map((row) => row.user_id)));
        const { data: completedRows, error: completionError } = await supabase
          .from('quiz_responses')
          .select('user_id')
          .in('user_id', rowUserIds)
          .eq('date', localDate);
        if (completionError) throw completionError;
        const completedUsers = new Set((completedRows ?? []).map((item: { user_id: string }) => item.user_id));
        for (const row of rows) {
          if (completedUsers.has(row.user_id)) completedQuizIds.add(row.id);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'completion_lookup_failed';
      console.error('[notification-dispatch] Quiz completion lookup failed; requeuing claimed batch:', message);
      const { error: requeueError } = await supabase
        .from('notification_schedule')
        .update({ status: 'pending', claimed_at: null, error: 'quiz_completion_lookup_retry' })
        .in('id', claimedRows.map((row) => row.id))
        .eq('status', 'sending');
      if (requeueError) {
        console.error('[notification-dispatch] Could not requeue after quiz completion lookup failure:', requeueError.message);
      }
      return NextResponse.json({ error: 'Could not verify quiz completion; delivery will retry' }, { status: 503 });
    }

    // Sanskara reminders are prepared up to 48 hours ahead from a subscription, a record and the recipient's opt-in. Any
    // of them can change before this run, so the database re-checks every one of them at the moment of sending
    // (sanskara_reminder_still_valid) and a reminder it does not vouch for is skipped, never sent. A row without the
    // opaque ids it was prepared on cannot be checked and is skipped. A check that could not be made at all (the call
    // failed) retries the batch: unknown is not valid, but it is not final either.
    const sanskaraInvalidIds = new Map<string, string>();
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const sanskaraRows = claimedRows.filter((row) => row.notification_type === 'sanskar_milestone');
    if (sanskaraRows.length > 0) {
      try {
        for (const row of sanskaraRows) {
          const metadata = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
            ? row.metadata as Record<string, unknown>
            : {};
          // The early-hand-over notice to the STARTER (the child has entered the code) carries `confirm_handover_id`, never `handover_id` or
          // `notice`. Its validity is the hand-over's and the starter's, asked about the ROW'S OWN user.
          if (metadata.confirm_handover_id !== undefined) {
            const confirmHandover = metadata.confirm_handover_id;
            const confirmGeneration = metadata.profile_generation;
            const confirmDate = metadata.local_date;
            if (
              metadata.notice !== undefined || metadata.handover_id !== undefined
              || typeof confirmHandover !== 'string' || !UUID_RE.test(confirmHandover)
              || !Number.isInteger(confirmGeneration)
              || typeof confirmDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(confirmDate)
            ) {
              sanskaraInvalidIds.set(row.id, 'sanskara_early_confirm_metadata_invalid');
              continue;
            }
            const { data: confirmValid, error: confirmValidError } = await supabase.rpc('sanskara_early_confirm_still_valid', {
              p_handover: confirmHandover,
              p_account: row.user_id,
              p_profile_generation: confirmGeneration as number,
            });
            if (confirmValidError) throw confirmValidError;
            if (confirmValid !== true) sanskaraInvalidIds.set(row.id, 'sanskara_early_confirm_no_longer_valid');
            continue;
          }
          // An early-hand-over approval notice (the other managers of a child, before 18) carries `handover_id` and no `notice`. Its
          // validity is the hand-over's and the recipient's, asked about the ROW'S OWN user.
          if (metadata.handover_id !== undefined) {
            const earlyHandover = metadata.handover_id;
            const earlyGeneration = metadata.profile_generation;
            const earlyDate = metadata.local_date;
            if (
              metadata.notice !== undefined
              || typeof earlyHandover !== 'string' || !UUID_RE.test(earlyHandover)
              || !Number.isInteger(earlyGeneration)
              || typeof earlyDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(earlyDate)
            ) {
              sanskaraInvalidIds.set(row.id, 'sanskara_early_approval_metadata_invalid');
              continue;
            }
            const { data: earlyValid, error: earlyValidError } = await supabase.rpc('sanskara_early_approval_still_valid', {
              p_handover: earlyHandover,
              p_account: row.user_id,
              p_profile_generation: earlyGeneration as number,
            });
            if (earlyValidError) throw earlyValidError;
            if (earlyValid !== true) sanskaraInvalidIds.set(row.id, 'sanskara_early_approval_no_longer_valid');
            continue;
          }
          // A hand-over notice (a child's managers, the hand-over at 18) shares the type but not the key space: it carries
          // `notice`, and its validity is the child's, not a subscription's. The account asked about is the row's own user.
          if (metadata.notice !== undefined) {
            const handoverSubject = metadata.subject_id;
            const handoverNotice = metadata.notice;
            const handoverGeneration = metadata.profile_generation;
            const handoverDate = metadata.local_date;
            if (
              typeof handoverSubject !== 'string' || !UUID_RE.test(handoverSubject)
              || typeof handoverNotice !== 'string' || !SANSKARA_HANDOVER_NOTICES.includes(handoverNotice as never)
              || !Number.isInteger(handoverGeneration)
              || typeof handoverDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(handoverDate)
            ) {
              sanskaraInvalidIds.set(row.id, 'sanskara_handover_metadata_invalid');
              continue;
            }
            const { data: handoverValid, error: handoverValidError } = await supabase.rpc('sanskara_handover_still_valid', {
              p_subject: handoverSubject,
              p_account: row.user_id,
              p_notice: handoverNotice,
              p_profile_generation: handoverGeneration as number,
              p_local_date: handoverDate,
            });
            if (handoverValidError) throw handoverValidError;
            if (handoverValid !== true) sanskaraInvalidIds.set(row.id, 'sanskara_handover_no_longer_valid');
            continue;
          }
          const subscriptionId = metadata.subscription_id;
          const generation = metadata.subscription_generation;
          const recordVersion = metadata.record_version;
          const profileGeneration = metadata.profile_generation;
          if (
            typeof subscriptionId !== 'string' || !UUID_RE.test(subscriptionId)
            || !Number.isInteger(generation) || !Number.isInteger(recordVersion) || !Number.isInteger(profileGeneration)
          ) {
            sanskaraInvalidIds.set(row.id, 'sanskara_reminder_metadata_invalid');
            continue;
          }
          const { data: stillValid, error: validError } = await supabase.rpc('sanskara_reminder_still_valid', {
            p_subscription: subscriptionId,
            p_generation: generation,
            p_record_version: recordVersion,
            p_profile_generation: profileGeneration,
          });
          if (validError) throw validError;
          if (stillValid !== true) sanskaraInvalidIds.set(row.id, 'sanskara_reminder_no_longer_valid');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'sanskara_validity_lookup_failed';
        console.error('[notification-dispatch] Sanskara send-time check failed; requeuing claimed batch:', message);
        const { error: requeueError } = await supabase
          .from('notification_schedule')
          .update({ status: 'pending', claimed_at: null, error: 'sanskara_validity_lookup_retry' })
          .in('id', claimedRows.map((row) => row.id))
          .eq('status', 'sending');
        if (requeueError) {
          console.error('[notification-dispatch] Could not requeue after Sanskara check failure:', requeueError.message);
        }
        return NextResponse.json({ error: 'Could not verify reminder eligibility; delivery will retry' }, { status: 503 });
      }
    }

    for (const row of claimedRows) {
      const profile = profileMap.get(row.user_id);
      if (!profile || profile.is_deleting) {
        const reason = profile?.is_deleting ? "account_deletion_pending" : "user_missing";
        skippedRows.push({ id: row.id, reason });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: "skipped",
          reason,
          provider: "expo",
        });
        continue;
      }

      const preferenceSkipReason = getNotificationPreferenceSkipReason(row, profile);
      if (preferenceSkipReason) {
        skippedRows.push({ id: row.id, reason: preferenceSkipReason });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: "skipped",
          reason: preferenceSkipReason,
          provider: "expo",
        });
        continue;
      }

      const sanskaraInvalidReason = sanskaraInvalidIds.get(row.id);
      if (sanskaraInvalidReason) {
        skippedRows.push({ id: row.id, reason: sanskaraInvalidReason });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: "skipped",
          reason: sanskaraInvalidReason,
          provider: "expo",
        });
        continue;
      }

      const quietSkipReason = getQuietHoursSkipReason(row, profile, now);
      if (quietSkipReason) {
        skippedRows.push({ id: row.id, reason: quietSkipReason });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: "skipped",
          reason: quietSkipReason,
          provider: "expo",
        });
        continue;
      }

      if (japaMissingDateIds.has(row.id)) {
        skippedRows.push({ id: row.id, reason: 'japa_completion_date_missing' });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: 'skipped',
          reason: 'japa_completion_date_missing',
          provider: 'expo',
        });
        continue;
      }

      if (shlokaMissingDateIds.has(row.id)) {
        skippedRows.push({ id: row.id, reason: 'shloka_completion_date_missing' });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: 'skipped',
          reason: 'shloka_completion_date_missing',
          provider: 'expo',
        });
        continue;
      }

      if (quizMissingDateIds.has(row.id)) {
        skippedRows.push({ id: row.id, reason: 'quiz_completion_date_missing' });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: 'skipped',
          reason: 'quiz_completion_date_missing',
          provider: 'expo',
        });
        continue;
      }

      if (completedQuizIds.has(row.id)) {
        skippedRows.push({ id: row.id, reason: 'quiz_completed_before_delivery' });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: 'skipped',
          reason: 'quiz_completed_before_delivery',
          provider: 'expo',
        });
        continue;
      }

      if (completedShlokaIds.has(row.id)) {
        skippedRows.push({ id: row.id, reason: 'shloka_completed_before_delivery' });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: 'skipped',
          reason: 'shloka_completed_before_delivery',
          provider: 'expo',
        });
        continue;
      }

      if (completedJapaIds.has(row.id)) {
        skippedRows.push({ id: row.id, reason: 'japa_completed_before_delivery' });
        dispatchAuditEvents.push({
          userId: row.user_id,
          notificationKey: row.notification_key,
          notificationType: row.notification_type,
          decision: 'skipped',
          reason: 'japa_completed_before_delivery',
          provider: 'expo',
        });
        continue;
      }

      eligibleRows.push(row);
    }

    // ── 4. Idempotent In-App Bell Record Insertion BEFORE Push Delivery ─────────
    const notifIdsByUserAndKey = new Map<string, string>();
    if (eligibleRows.length > 0) {
      const bellNotifications = eligibleRows.map((row) => {
        const meta = (row.metadata ?? {}) as Record<string, any>;
        const notifType = row.notification_type ?? "generic";
        const actionPath = getScheduledNotificationActionPath(row);
        const emoji = meta.emoji ?? (
          notifType === "mood_checkin" ? "🌿" :
          notifType === "nitya_madhyahn" ? "🌞" :
          notifType === "nitya_sandhya" ? "🪔" :
          notifType === "sattvic_reminder" ? "🕉️" : "🔔"
        );
        const bellType = (meta.type as "festival" | "mandali" | "streak" | "seva" | "general" | "nitya") ?? (
          notifType.startsWith("nitya") || notifType === "sattvic_reminder" ? "nitya" : "general"
        );

        return {
          user_id:          row.user_id,
          title:            row.title,
          body:             row.body,
          emoji,
          type:             bellType,
          action_url:       actionPath,
          notification_key: row.notification_key,
          local_date:       meta.local_date ?? nowIso.slice(0, 10),
          sent_timezone:    meta.timezone ?? "UTC",
        };
      });

      for (let i = 0; i < bellNotifications.length; i += 100) {
        const batch = bellNotifications.slice(i, i + 100);
        await supabase
          .from("notifications")
          .upsert(batch, { onConflict: "user_id,notification_key", ignoreDuplicates: true });
      }

      // Resolve the actual notifications.id values for delivery auditing (avoids foreign key mismatch with notification_schedule.id)
      const allKeys = eligibleRows.map((r) => r.notification_key).filter(Boolean);
      const allUserIds = [...new Set(eligibleRows.map((r) => r.user_id))];
      if (allKeys.length > 0 && allUserIds.length > 0) {
        for (let i = 0; i < allKeys.length; i += 100) {
          const keyChunk = allKeys.slice(i, i + 100);
          const { data: notifRows } = await supabase
            .from("notifications")
            .select("id, user_id, notification_key")
            .in("user_id", allUserIds)
            .in("notification_key", keyChunk);

          if (notifRows) {
            for (const n of notifRows) {
              if (n.notification_key) {
                notifIdsByUserAndKey.set(`${n.user_id}:${n.notification_key}`, n.id);
              }
            }
          }
        }
      }
    }

    // ── 5. Send pushes, grouped by identical content, with per-group error isolation ──
    // Rows sharing (notification_type, title, body, actionUrl) get one batched
    // push call instead of one per row -- this replaces what was previously up
    // to 200 sequential HTTP round-trips to the push provider on every
    // 10-minute run. Sanskara reminders take the same path: their payload no
    // longer carries a per-event id (only a neutral type and the route), so a
    // shared batch `data` object represents every row exactly.
    const succeededIds: string[] = [];
    const failedRows: Array<{ id: string; retry_count: number; error: string }> = [];

    type EligibleRow = (typeof eligibleRows)[number];
    const pushGroups = new Map<string, EligibleRow[]>();

    for (const row of eligibleRows) {
      const notifType = row.notification_type ?? "generic";
      const actionPath = getScheduledNotificationActionPath(row);
      const groupKey = `${notifType} ${row.title} ${row.body} ${actionPath}`;
      const group = pushGroups.get(groupKey);
      if (group) group.push(row);
      else pushGroups.set(groupKey, [row]);
    }

    async function dispatchRowGroup(rows: EligibleRow[], data: Record<string, string>) {
      if (rows.length === 0) return;
      const first = rows[0];
      const notifType = first.notification_type ?? "generic";
      const actionPath = getScheduledNotificationActionPath(first);
      const actionUrl = new URL(actionPath, new URL(request.url).origin).toString();
      const notificationKeysByUserId: Record<string, string> = {};
      const notificationIdsByUserId: Record<string, string> = {};
      for (const row of rows) {
        notificationKeysByUserId[row.user_id] = row.notification_key;
        const bellNotifId = notifIdsByUserAndKey.get(`${row.user_id}:${row.notification_key}`);
        if (bellNotifId) {
          notificationIdsByUserId[row.user_id] = bellNotifId;
        }
      }

      try {
        const result = await sendPushNotification({
          userIds: rows.map((r) => r.user_id),
          title:   first.title,
          body:    first.body,
          url:     actionUrl,
          data,
        }, {
          type: notifType,
          notificationKeysByUserId,
          notificationIdsByUserId,
        });

        const sentSet = new Set(result.sentUserIds);
        const skippedSet = new Set(result.skippedUserIds);

        for (const row of rows) {
          if (sentSet.has(row.user_id)) {
            succeededIds.push(row.id);
            dispatchAuditEvents.push({
              userId: row.user_id, notificationKey: row.notification_key,
              notificationType: row.notification_type, decision: "sent", reason: null, provider: "expo",
            });
          } else if (skippedSet.has(row.user_id)) {
            // No registered push token -- the in-app bell notification was
            // already saved in step 4, so there's nothing a retry would fix.
            // Terminal, non-retrying outcome via the same skippedRows path
            // (and its existing batched status update) as an eligibility skip.
            skippedRows.push({ id: row.id, reason: "no_push_token" });
            dispatchAuditEvents.push({
              userId: row.user_id, notificationKey: row.notification_key,
              notificationType: row.notification_type, decision: "skipped", reason: "no_push_token", provider: "expo",
            });
          } else {
            // Genuine Expo error (or, defensively, any user_id the result
            // didn't classify at all) -- the only category that should retry.
            const nextRetry = (row.retry_count ?? 0) + 1;
            failedRows.push({ id: row.id, retry_count: nextRetry, error: "Push dispatch failed" });
            dispatchAuditEvents.push({
              userId: row.user_id, notificationKey: row.notification_key,
              notificationType: row.notification_type, decision: "failed", reason: "Push dispatch failed", provider: "expo",
            });
          }
        }
      } catch (err: any) {
        // The whole group failed before any per-user classification was
        // possible (network-layer crash, etc.) -- isolate this to just this
        // group's own rows, matching the original per-row isolation guarantee.
        const errorMsg = err?.message || "Push dispatch failed";
        for (const row of rows) {
          const nextRetry = (row.retry_count ?? 0) + 1;
          failedRows.push({ id: row.id, retry_count: nextRetry, error: errorMsg });
          dispatchAuditEvents.push({
            userId: row.user_id, notificationKey: row.notification_key,
            notificationType: row.notification_type, decision: "failed", reason: errorMsg, provider: "expo",
          });
        }
      }
    }

    for (const rows of pushGroups.values()) {
      const notifType = rows[0].notification_type ?? "generic";
      await dispatchRowGroup(rows, { type: getPushPayloadType(notifType) });
    }

    // ── 6. Update succeeded rows to status='sent' in batches of 100 ─────────
    if (succeededIds.length > 0) {
      for (let i = 0; i < succeededIds.length; i += 100) {
        const batchIds = succeededIds.slice(i, i + 100);
        await supabase
          .from("notification_schedule")
          .update({ status: "sent", sent_at: nowIso, error: null })
          .in("id", batchIds);
      }
    }

    // ── 7. Batch update skipped rows (grouped by reason) ──────────────────────
    if (skippedRows.length > 0) {
      const skippedByReason = new Map<string, string[]>();
      for (const s of skippedRows) {
        if (!skippedByReason.has(s.reason)) skippedByReason.set(s.reason, []);
        skippedByReason.get(s.reason)!.push(s.id);
      }

      for (const [reason, ids] of skippedByReason.entries()) {
        for (let i = 0; i < ids.length; i += 100) {
          await supabase
            .from("notification_schedule")
            .update({ status: "skipped", error: reason })
            .in("id", ids.slice(i, i + 100));
        }
      }
    }

    // ── 8. Batch update failed rows (grouped by status, retry_count, error) ───
    if (failedRows.length > 0) {
      const failedGroups = new Map<string, { status: string; retry_count: number; error: string; ids: string[] }>();
      for (const f of failedRows) {
        const status = f.retry_count >= 3 ? "failed" : "pending";
        const key = status + ":" + f.retry_count + ":" + f.error;
        if (!failedGroups.has(key)) {
          failedGroups.set(key, { status, retry_count: f.retry_count, error: f.error, ids: [] });
        }
        failedGroups.get(key)!.ids.push(f.id);
      }

      for (const group of failedGroups.values()) {
        for (let i = 0; i < group.ids.length; i += 100) {
          await supabase
            .from("notification_schedule")
            .update({ status: group.status, retry_count: group.retry_count, error: group.error })
            .in("id", group.ids.slice(i, i + 100));
        }
      }
    }

    // ── 9. Record append-only dispatch audit events (survives 90-day retention cleanup) ──
    if (dispatchAuditEvents.length > 0) {
      await recordNotificationDispatchBatch(dispatchAuditEvents, supabase);
    }

    emitEvent({
      severity: "P3",
      domain: "notifications",
      route: "/api/cron/notification-dispatch",
      latency_ms: Date.now() - startTime,
      context: {
        status: "dispatched",
        claimed: claimedRows.length,
        succeeded: succeededIds.length,
        skipped: skippedRows.length,
        failed: failedRows.length,
      },
    });

    return NextResponse.json({
      message: "Notification dispatch completed",
      claimed: claimedRows.length,
      succeeded: succeededIds.length,
      skipped: skippedRows.length,
      failed: failedRows.length,
    });
  } catch (error: any) {
    const message = error instanceof Error ? error.message : String(error);
    const isDatabaseDown = /PGRST|timeout|ECONNREFUSED|connect|57014|503/i.test(message);
    emitError("notifications", error, isDatabaseDown ? "P0" : "P2", { route: "/api/cron/notification-dispatch" });
    console.error("[notification-dispatch] Cron crashed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Dispatcher crashed" },
      { status: 500 }
    );
  }
}

export const GET = withCronTelemetry('/api/cron/notification-dispatch', handleGET, { record: 'slow_or_failed', triggeredBy: 'pg_cron' });
