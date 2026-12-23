import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { createAdminClient } from '@/lib/supabase-admin';

// `award_karma` is callable by the service role only; calling it with the person's own client is refused by the database.
// Its daily cap is per reason and per day, so on its own it would pay the same lesson or question again tomorrow. This
// pays a reason (or one event under a reason) a single time, ever.

type AwardOnce = {
  userId: string;
  reason: string;
  amount: number;
  date: string;
  sourceRoute: string;
  metadata?: Record<string, string | number>;
  /** Match earlier awards on this metadata.event_id too, for a reason shared by many events. */
  eventId?: string;
};

/** Returns the karma awarded: 0 when it was already paid. Throws when the database cannot be asked. */
export async function awardKarmaOnce(award: AwardOnce): Promise<number> {
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS }) as any;

  let earlier = admin.from('karma_ledger').select('id').eq('user_id', award.userId).eq('reason', award.reason);
  if (award.eventId) earlier = earlier.eq('metadata->>event_id', award.eventId);
  const { data: paid, error: readError } = await earlier.limit(1);
  if (readError) throw readError;
  if (paid && paid.length > 0) return 0;

  const { data, error } = await admin.rpc('award_karma', {
    p_user_id: award.userId,
    p_reason: award.reason,
    p_amount: award.amount,
    p_date: award.date,
    // The cap equals one award, so two requests arriving together pay once: the function locks the profile row.
    p_daily_cap: award.amount,
    p_source_route: award.sourceRoute,
    p_metadata: award.metadata ?? null,
  });
  if (error) throw error;
  return typeof data === 'number' ? data : 0;
}
