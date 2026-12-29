import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { NotificationCandidateInsert } from '@/types/database';
import { getCandidateTypePipelineMode, isCandidateResolverGloballyEnabled } from '@/lib/notification-candidate-pipeline-mode';
import { buildNotificationSafetyResponse, getNotificationSafetyState } from '@/lib/notification-safety';
import {
  buildFamilyOccasionCandidates,
  selectNewFamilyOccasionCandidates,
  type ExistingOccasionCandidate,
  type FamilyOccasionCalendar,
  type FamilyOccasionEvent,
  type FamilyOccasionMember,
  type FamilyOccasionMembership,
  type FamilyOccasionProfile,
} from '@/lib/kul-family-occasion-candidate';
import { withCronTelemetry } from '@/lib/monitoring/with-cron-telemetry';
import { SUPABASE_CRON_TIMEOUT_MS, supabaseGlobalOptions } from '@/lib/supabase-timeouts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 500;
const ID_BATCH_SIZE = 100;

function batches<T>(values: T[], size: number): T[][] {
  const output: T[][] = [];
  for (let index = 0; index < values.length; index += size) output.push(values.slice(index, index + size));
  return output;
}

/** Every row for the given ids, read in pages ordered by id. A failed read throws: it is never "no rows". */
async function readRowsForIds<T extends { id: string }>(
  supabase: SupabaseClient,
  table: 'kul_members' | 'kuls' | 'kul_events' | 'kul_family_members',
  select: string,
  foreignKey: 'user_id' | 'kul_id' | 'id',
  ids: string[],
  eventTypes?: string[],
): Promise<T[]> {
  const results: T[] = [];
  for (const idBatch of batches(ids, ID_BATCH_SIZE)) {
    let lastId: string | null = null;
    for (;;) {
      let query = supabase.from(table).select(select).in(foreignKey, idBatch).order('id', { ascending: true }).limit(PAGE_SIZE);
      if (eventTypes) query = query.in('event_type', eventTypes);
      if (lastId) query = query.gt('id', lastId);
      const { data, error } = await query;
      if (error) throw new Error(`${table} query failed: ${error.message}`);
      const page = (data ?? []) as unknown as T[];
      results.push(...page);
      if (page.length < PAGE_SIZE) break;
      lastId = page[page.length - 1].id;
    }
  }
  return results;
}

async function readOptedInProfiles(supabase: SupabaseClient): Promise<FamilyOccasionProfile[]> {
  const profiles: FamilyOccasionProfile[] = [];
  let lastId: string | null = null;
  for (;;) {
    let query = supabase.from('profiles')
      .select('id, timezone, app_language, date_of_birth, wants_family_occasion_reminders, family_occasion_time, family_occasion_opt_in_generation, notification_quiet_hours_start, notification_quiet_hours_end')
      .eq('wants_family_occasion_reminders', true)
      .or('is_deleting.is.null,is_deleting.eq.false')
      .order('id', { ascending: true })
      .limit(PAGE_SIZE);
    if (lastId) query = query.gt('id', lastId);
    const { data, error } = await query;
    if (error) throw new Error(`Opted-in profile query failed: ${error.message}`);
    const page = (data ?? []) as unknown as FamilyOccasionProfile[];
    profiles.push(...page);
    if (page.length < PAGE_SIZE) break;
    lastId = page[page.length - 1].id;
  }
  return profiles;
}

async function readExistingCandidates(
  supabase: SupabaseClient,
  planned: NotificationCandidateInsert[],
): Promise<ExistingOccasionCandidate[]> {
  const existing: ExistingOccasionCandidate[] = [];
  for (const batch of batches(planned, ID_BATCH_SIZE)) {
    const userIds = [...new Set(batch.map((candidate) => candidate.user_id))];
    const localDates = [...new Set(batch.map((candidate) => candidate.local_date))];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await supabase.from('notification_candidates')
        .select('user_id, local_date, event_instance, status, scheduled_for')
        .eq('event_type', 'family_occasion')
        .in('user_id', userIds)
        .in('local_date', localDates)
        .order('id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw new Error(`Existing family-occasion candidate query failed: ${error.message}`);
      const page = (data ?? []) as ExistingOccasionCandidate[];
      existing.push(...page);
      if (page.length < PAGE_SIZE) break;
    }
  }
  return existing;
}

async function handleGET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const pipelineMode = getCandidateTypePipelineMode('family_occasion');
  const resolverEnabled = isCandidateResolverGloballyEnabled();
  if (pipelineMode !== 'candidate' || !resolverEnabled) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: 'family_occasion_candidate_pipeline_not_enabled',
      pipelineMode,
      resolverEnabled,
    });
  }

  const safety = getNotificationSafetyState('family_occasion', request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: 'Missing Supabase environment' }, { status: 500 });

  const supabase = createClient(url, serviceKey, supabaseGlobalOptions(SUPABASE_CRON_TIMEOUT_MS));
  try {
    const profiles = await readOptedInProfiles(supabase);
    const memberships = profiles.length === 0 ? [] : await readRowsForIds<FamilyOccasionMembership>(
      supabase, 'kul_members', 'id, user_id, kul_id', 'user_id', profiles.map((profile) => profile.id),
    );
    const kulIds = [...new Set(memberships.map((membership) => membership.kul_id))];

    const [calendars, events, familyMembers] = await Promise.all([
      readRowsForIds<FamilyOccasionCalendar>(
        supabase, 'kuls', 'id, remembrance_generation, calendar_latitude, calendar_longitude, calendar_timezone, calendar_month_system', 'id', kulIds,
      ),
      readRowsForIds<FamilyOccasionEvent>(
        supabase, 'kul_events', 'id, remembrance_generation, kul_id, member_id, event_type, event_date, recurring, date_system, masa, paksha, tithi, month_system, masa_is_adhika, tithi_resolution', 'kul_id', kulIds,
        ['birthday', 'anniversary'],
      ),
      readRowsForIds<FamilyOccasionMember>(
        supabase, 'kul_family_members', 'id, kul_id, is_alive, spouse_id, linked_user_id, remembrance_generation', 'kul_id', kulIds,
      ),
    ]);

    const now = new Date();
    const built = buildFamilyOccasionCandidates({ profiles, memberships, calendars, events, familyMembers, now });
    const newCandidates = selectNewFamilyOccasionCandidates(
      built.candidates,
      await readExistingCandidates(supabase, built.candidates),
      now,
    );

    if (safety.isDryRun || safety.skipDelivery) {
      return NextResponse.json(buildNotificationSafetyResponse('family_occasion', safety, {
        eligibleCount: built.candidates.length,
        skippedCount: built.unresolvedCount,
        wouldInsertCount: newCandidates.length,
        wouldSendCount: 0,
      }));
    }

    // One at a time: the database refuses a candidate whose family data changed since it was read, and one refusal
    // must not take everyone else's reminder with it.
    let candidatesCreated = 0;
    let candidatesRefused = 0;
    for (const candidate of newCandidates) {
      const { data, error } = await supabase.from('notification_candidates').upsert(candidate, {
        onConflict: 'user_id,event_type,event_id,event_instance,local_date,audience_variant',
        ignoreDuplicates: true,
      }).select('id');
      if (error) {
        if (error.code !== '23514') throw new Error(`Family occasion candidate insert failed: ${error.message}`);
        candidatesRefused += 1;
        continue;
      }
      candidatesCreated += data?.length ?? 0;
    }

    const summary = {
      optedInProfiles: profiles.length,
      candidatesConsidered: built.candidates.length,
      candidatesCreated,
      candidatesRefused,
      unresolvedCount: built.unresolvedCount,
    };
    console.info('[kul-family-occasions] producer completed', summary);
    return NextResponse.json({ success: true, pipeline_mode: 'candidate', ...summary });
  } catch (error) {
    console.error('[kul-family-occasions] producer failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Family occasion candidate generation failed' }, { status: 503 });
  }
}

export const GET = withCronTelemetry('/api/cron/kul-family-occasions', handleGET, { record: 'slow_or_failed' });
