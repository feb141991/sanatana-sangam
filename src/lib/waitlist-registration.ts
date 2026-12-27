import type { createServiceRoleSupabaseClient } from '@/lib/admin';

type AdminClient = ReturnType<typeof createServiceRoleSupabaseClient>;

export type WaitlistRegistration = {
  email: string;
  tradition: string | null;
  name: string | null;
  source: string;
  timezone: string | null;
  referred_by_number: number | null;
  referral_source: string | null;
};

type WaitlistRow = { id: string; founding_number: number | null };

const UNIQUE_VIOLATION = '23505';
const RETURNED_FIELDS = 'id, founding_number';

// `_` and `%` are wildcards in ILIKE and legal in an address: unescaped, a_b@x.com would match acb@x.com.
function exactIlike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

async function updateExisting(supabase: AdminClient, input: WaitlistRegistration): Promise<WaitlistRow | null> {
  const { data: existing, error: readError } = await supabase
    .from('waitlist')
    .select(RETURNED_FIELDS)
    .ilike('email', exactIlike(input.email))
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (readError) throw readError;
  if (!existing) return null;

  // A repeat request fills in or refreshes details; a field left blank never erases what was given before.
  const { email: _email, ...details } = input;
  const patch = Object.fromEntries(Object.entries(details).filter(([, value]) => value !== null));
  const { data, error } = await supabase
    .from('waitlist')
    .update(patch)
    .eq('id', existing.id)
    .select(RETURNED_FIELDS)
    .single();
  if (error) throw error;
  return data;
}

/** Records an early-access request, or updates the earlier one for the same address. Sends no email. */
export async function registerWaitlistInterest(supabase: AdminClient, input: WaitlistRegistration): Promise<WaitlistRow> {
  const updated = await updateExisting(supabase, input);
  if (updated) return updated;

  const { data, error } = await supabase.from('waitlist').insert(input).select(RETURNED_FIELDS).single();
  if (!error) return data;
  if (error.code !== UNIQUE_VIOLATION) throw error;

  // Another request for this address was saved between the read and the insert.
  const raced = await updateExisting(supabase, input);
  if (!raced) throw error;
  return raced;
}
