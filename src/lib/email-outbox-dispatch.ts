import { after } from 'next/server';

import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { processEmailOutboxBatch } from '@/lib/email-outbox';
import { DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS } from '@/lib/supabase-timed-fetch';

// One parallel group of the worker, so a run is bounded by a single provider timeout.
const IMMEDIATE_BATCH_LIMIT = 5;

/**
 * Starts the outbox worker once the current response has been sent, so an email the caller has just queued does not
 * wait for the five-minute cron. The queued row stays the record: if this run fails or never starts, the cron sends it.
 * Claims use SKIP LOCKED, so running alongside the cron cannot send a row twice. Never throws into the request.
 */
export function deliverQueuedEmailSoon(): void {
  // Same precondition as the cron. Without a provider key a claimed row would be spent on a send that cannot succeed.
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_SUPPRESSION_HMAC_KEY) return;
  try {
    after(async () => {
      try {
        const supabase = createServiceRoleSupabaseClient({ timeoutMs: DEFAULT_SUPABASE_HEALTH_TIMEOUT_MS });
        await processEmailOutboxBatch(supabase, undefined, IMMEDIATE_BATCH_LIMIT);
      } catch (error) {
        console.error('[email-outbox] immediate run failed; the cron will retry', error instanceof Error ? error.message : 'unknown');
      }
    });
  } catch (error) {
    console.error('[email-outbox] immediate run not scheduled; the cron will send', error instanceof Error ? error.message : 'unknown');
  }
}
