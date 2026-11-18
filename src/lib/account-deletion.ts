import { createServiceRoleSupabaseClient } from '@/lib/admin';
import { revokeAppleAuthorizationForUser } from '@/lib/apple-auth-service';
import { enqueueDeletionCompletedNotice } from '@/lib/account-deletion-notices';
import { ACCOUNT_DELETION_COOL_OFF_DAYS, purgeAfterFromRequestedAt } from '@/lib/account-deletion-policy';
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export { DELETION_REASONS } from '@/lib/account-deletion-reasons';
export { ACCOUNT_DELETION_COOL_OFF_DAYS, purgeAfterFromRequestedAt } from '@/lib/account-deletion-policy';

// Single source of truth for the account-deletion cool-off window, shared by
// the request/cancel/status API routes (src/app/api/user/delete/*), the
// account-deletion workflow, and the purge cron fallback so the window
// promised to the user in copy always matches what the backend enforces.
type PendingDeletionRow = { id: string; deletion_requested_at: string };

export async function purgeDeletedAccountById(userId: string, expectedDeletionRequestedAt?: string) {
  const admin = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });

  let query = admin
    .from('profiles')
    .select('id, deletion_requested_at')
    .eq('id', userId)
    .eq('is_deleting', true);

  if (expectedDeletionRequestedAt) query = query.eq('deletion_requested_at', expectedDeletionRequestedAt);

  const { data: row, error: queryError } = await query.maybeSingle();
  if (queryError) throw new Error(`Could not read pending deletion: ${queryError.message}`);
  if (!row) return { id: userId, success: false, skipped: true, reason: 'not_pending' };

  const purgeAfter = purgeAfterFromRequestedAt((row as PendingDeletionRow).deletion_requested_at);
  if (Date.now() < new Date(purgeAfter).getTime()) {
    return { id: userId, success: false, skipped: true, reason: 'cool_off_active', purgeAfter };
  }

  return await hardDeleteAccount(userId);
}

export async function purgeDueDeletedAccounts({ dryRun = false } = {}) {
  const admin = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const cutoff = new Date(Date.now() - ACCOUNT_DELETION_COOL_OFF_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { data: pending, error: queryError } = await admin
    .from('profiles')
    .select('id, deletion_requested_at')
    .eq('is_deleting', true)
    .lt('deletion_requested_at', cutoff);

  if (queryError) throw new Error(queryError.message);

  const targets = (pending ?? []) as PendingDeletionRow[];

  if (dryRun) {
    return {
      dryRun: true,
      cutoff,
      targetCount: targets.length,
      targetIds: targets.map((row) => row.id),
    };
  }

  const results: { id: string; success: boolean; error?: string }[] = [];
  for (const row of targets) {
    results.push(await hardDeleteAccount(row.id));
  }

  const purged = results.filter((result) => result.success).length;
  const failed = results.filter((result) => !result.success);

  return {
    dryRun: false,
    cutoff,
    targetCount: targets.length,
    purged,
    failed,
  };
}

type StorageAdmin = ReturnType<typeof createServiceRoleSupabaseClient>;

const STORAGE_LIST_PAGE_SIZE = 100;
const STORAGE_REMOVE_BATCH_SIZE = 100;
const STORAGE_MAX_FOLDER_DEPTH = 5;

// Buckets whose objects are addressed by user id, and the prefixes to clear.
// `avatars` holds `{userId}/avatar.*` and `profiles/{userId}/home_cover_*`.
// `pathshala-recordings` is assumed to use the same `{userId}/` prefix; no
// upload code exists yet, so confirm the layout when recordings ship. NOT
// `kuls/{kulId}/...` in avatars: that is shared family content owned by the
// Kul, and must survive one member's account deletion. `shoonaya-tts-cache`
// is shared content keyed by text, not by user.
function userStorageTargets(userId: string) {
  return [
    { bucket: 'avatars', prefixes: [userId, `profiles/${userId}`] },
    { bucket: 'pathshala-recordings', prefixes: [userId] },
  ];
}

// Lists every object under a prefix. Storage `list` returns one folder level
// and at most one page per call, so a single call silently misses files once
// a user has more than a page of them or any nested folder. Folders come back
// as entries with a null id.
async function collectObjectPaths(
  admin: StorageAdmin,
  bucket: string,
  prefix: string,
  depth = 0,
): Promise<string[]> {
  const paths: string[] = [];

  for (let offset = 0; ; offset += STORAGE_LIST_PAGE_SIZE) {
    const { data: entries, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: STORAGE_LIST_PAGE_SIZE, offset });
    if (error) throw new Error('storage_list_failed');
    if (!entries || entries.length === 0) break;

    for (const entry of entries) {
      const fullPath = `${prefix}/${entry.name}`;
      if (entry.id === null) {
        if (depth >= STORAGE_MAX_FOLDER_DEPTH) throw new Error('storage_folder_depth_exceeded');
        paths.push(...await collectObjectPaths(admin, bucket, fullPath, depth + 1));
      } else {
        paths.push(fullPath);
      }
    }

    if (entries.length < STORAGE_LIST_PAGE_SIZE) break;
  }

  return paths;
}

// Delete all user-owned storage before removing their identity. A partial
// storage failure leaves the deletion request pending so the purge cron can
// retry; deleting the account first would make any remaining private files
// difficult to find and remove later.
async function deleteUserStorageObjects(admin: StorageAdmin, userId: string) {
  for (const { bucket, prefixes } of userStorageTargets(userId)) {
    for (const prefix of prefixes) {
      const paths = await collectObjectPaths(admin, bucket, prefix);
      for (let index = 0; index < paths.length; index += STORAGE_REMOVE_BATCH_SIZE) {
        const { error: removeError } = await admin.storage
          .from(bucket)
          .remove(paths.slice(index, index + STORAGE_REMOVE_BATCH_SIZE));
        if (removeError) throw new Error('storage_remove_failed');
      }
    }
  }
}

async function hardDeleteAccount(userId: string): Promise<{ id: string; success: boolean; error?: string }> {
  const admin = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  let accountEmail: string | null = null;
  try {
    const { data: authUser } = await admin.auth.admin.getUserById(userId);
    accountEmail = authUser?.user?.email ?? null;
  } catch {
    // Deletion must be able to proceed if a confirmation address cannot be read.
  }

  try {
    await deleteUserStorageObjects(admin, userId);
  } catch (error) {
    const knownCodes = new Set([
      'storage_list_failed',
      'storage_remove_failed',
      'storage_folder_depth_exceeded',
    ]);
    const code = error instanceof Error && knownCodes.has(error.message) ? error.message : 'storage_cleanup_failed';
    console.error('[account-deletion] storage cleanup failed', { stage: code });
    return { id: userId, success: false, error: 'storage_cleanup_failed' };
  }

  // ── Apple TN3194 revocation (best-effort, never blocks deletion) ─────────
  // Must be called BEFORE auth.admin.deleteUser so the auth.identities record
  // is still present for identity-binding validation. Any non-'revoked' outcome
  // is logged but does not abort deletion. Apple requires deletion succeeds even
  // when Apple credentials are unavailable. ON DELETE CASCADE is the final net.
  const revokeResult = await revokeAppleAuthorizationForUser(userId);
  if (revokeResult !== 'revoked' && revokeResult !== 'not_found') {
    console.warn(`account-deletion: Apple revocation outcome for ${userId}: ${revokeResult}`);
  }

  // Clean up non-cascading child references before auth delete
  await admin.from("recommendations").delete().eq("user_id", userId);
  await admin.from("calendar_subscriptions").delete().eq("user_id", userId);
  await admin.from("apple_auth_tokens").delete().eq("user_id", userId);

  const { error: authDeleteError } = await admin.auth.admin.deleteUser(userId);
  if (authDeleteError) {
    const alreadyGone = /user not found/i.test(authDeleteError.message);
    if (!alreadyGone) {
      console.error(`account-deletion: auth delete failed for ${userId}:`, authDeleteError);
      return { id: userId, success: false, error: authDeleteError.message };
    }
  }

  const { error: profileDeleteError } = await admin.from('profiles').delete().eq('id', userId);
  if (profileDeleteError) {
    console.error(`account-deletion: profile delete failed for ${userId}:`, profileDeleteError);
    return { id: userId, success: false, error: profileDeleteError.message };
  }

  if (accountEmail) {
    const queued = await enqueueDeletionCompletedNotice(userId, accountEmail);
    if (queued === 'failed') console.error('account-deletion: completion receipt could not be queued');
  }

  return { id: userId, success: true };
}
