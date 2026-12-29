import 'server-only';

import { after } from 'next/server';

import { filterFinalCalendarOccurrences } from '@/lib/calendar/regional-calendar-provenance';
import { createAdminClient } from '@/lib/supabase-admin';
import { createMandaliPromptAdminClient } from '@/lib/mandali-prompt-admin';
import { whereReferenceCalendar } from '@/lib/calendar/reference-calendar';
import { filterAuthoredItems, filterProfileRows, getUserSafetyState, type UserSafetyState } from '@/lib/user-safety';
import { decodeFeedCursor, encodeFeedCursor, formatIdListLiteral } from '@/lib/mandali-cursor';
import {
  getMandaliPromptDate,
  localizeMandaliPrompt,
  selectMandaliPromptForDate,
  selectMandaliPromptForObservanceOrDate,
  type MandaliPromptText,
} from '@/lib/mandali-prompts';
import type { MandaliCommentPreview, MandaliData, MandaliFeedPage, MandaliFeedPost, MandaliPoll, MandaliProfile, MandaliPublicIdentity } from '@/lib/mandali-contract';
import type { EventRsvp, Post, PostComment, PostCommentWithAuthor, PostWithAuthor, Profile } from '@/types/database';
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

const BLEND_THRESHOLD = 5;
const FEED_PAGE_DEFAULT_LIMIT = 20;
const FEED_PAGE_MAX_LIMIT = 50;
const COMMENT_PREVIEW_COUNT = 2;
const COMMENT_PAGE_DEFAULT_LIMIT = 30;
const COMMENT_PAGE_MAX_LIMIT = 100;
// Highlighted comments are rare (moderator/author picks) and always shown
// in full regardless of page -- this only guards against a pathological
// number of them, not a normal thread's worth.
const COMMENT_HIGHLIGHTED_CAP = 20;

// Mandali conversation-starter prompts (product research: Hostelworld's
// "Linkup" pattern -- give people a reason to post instead of a blank feed).
// See supabase/migrations/*_create_mandali_prompts.sql and
// scripts/seed-mandali-prompt-author.ts.
const MANDALI_PROMPT_AUTHOR_ID = process.env.MANDALI_PROMPT_AUTHOR_ID;

/**
 * Materializes the weekly conversation-starter prompt as a real, pinned post --
 * once per Mandali per UTC week (rotating every Monday at 00:00 UTC), the first
 * time anyone reads that Mandali's feed that week. Selection is deterministic
 * over an id-sorted curated pool; the stored post remains English while feed
 * hydration supplies Hindi or Punjabi text for viewers who selected those app
 * languages.
 *
 * Write goes through the service-role admin client, never a user's own
 * RLS-scoped one -- same reasoning as getOrMaterializeOccurrences in
 * src/lib/calendar/resolve-occurrences.ts: posts' RLS insert policy
 * (native_phase0_mandali_security.sql) requires auth.uid() = author_id,
 * which a system-authored post can never satisfy under a user's own client.
 *
 * Best-effort: any failure here is logged and swallowed -- a prompt that
 * fails to materialize must never break loading the rest of the feed. The
 * database's (mandali_id, mandali_prompt_date) unique constraint closes the
 * concurrent-first-read race rather than relying on this function's lookup.
 *
 * Off the feed's critical path (reliability plan item 7): both call sites
 * below schedule this via next/server's `after()` instead of awaiting it
 * before the posts query, since a cold cache-miss day's worst case here is
 * up to 6 sequential DB round trips. The existing unique-constraint/best-
 * effort design already tolerated the *concurrent*-first-reader race; this
 * just extends the same tolerance to the *very first* reader of the day --
 * they may not see today's prompt in their own response, only on the next
 * feed read once materialization has finished in the background.
 *
 * `mandali_prompts.tradition` exists for future scoping, but public.mandalis
 * (supabase/schema.sql) has no tradition column of its own to match against
 * -- a Mandali is a place-based circle, not a tradition-based one -- so this
 * only ever selects the tradition-IS-NULL ("shown to everyone") slice of the
 * pool for now.
 */
export async function ensureTodaysMandaliPrompt(
  mandaliId: string,
): Promise<void> {
  if (!MANDALI_PROMPT_AUTHOR_ID) return;

  try {
    const admin = createMandaliPromptAdminClient();
    const promptDate = getMandaliPromptDate();

    const { data: existing, error: existingError } = await admin
      .from('posts')
      .select('id')
      .eq('mandali_id', mandaliId)
      .eq('mandali_prompt_date', promptDate)
      .limit(1)
      .maybeSingle();
    if (existingError) throw existingError;

    if (!existing) {
      // Check for canonical primary observances during this week to pick a calendar-aware prompt
      const weekEndDate = new Date(Date.parse(`${promptDate}T00:00:00.000Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
      const { data: occurrences } = await whereReferenceCalendar(
        admin
          .from('observance_occurrences')
          .select('date, manual_date_override, source_provenance, observance_definitions(slug, kind, display_name, tradition, verification_type)')
          .gte('date', promptDate)
          .lte('date', weekEndDate),
      )
        .order('date', { ascending: true })
        .limit(10);

      const observanceTags: string[] = [];
      // A Sikh row without SGPC proof is not a known date, so it must not choose the prompt.
      for (const occ of filterFinalCalendarOccurrences(occurrences ?? [])) {
        const def = (occ as any).observance_definitions;
        if (def?.slug) {
          observanceTags.push(def.slug);
          if (def.slug.includes('ekadashi')) observanceTags.push('ekadashi');
          if (def.slug.includes('purnima')) observanceTags.push('purnima');
          if (def.slug.includes('amavasya')) observanceTags.push('amavasya');
          if (def.slug.includes('shivratri')) observanceTags.push('shivratri');
          if (def.slug.includes('navratri')) observanceTags.push('navratri');
        }
        if (def?.kind) observanceTags.push(def.kind);
      }

      const { data: pool, error: poolError } = await admin
        .from('mandali_prompts')
        .select('id, text_en, text_hi, text_pa, observance_tag')
        .eq('active', true)
        .is('tradition', null)
        .order('id', { ascending: true });
      if (poolError) throw poolError;

      const chosen = selectMandaliPromptForObservanceOrDate(
        (pool ?? []) as MandaliPromptText[],
        promptDate,
        observanceTags
      );
      if (!chosen) return;

      const { error: insertError } = await admin.from('posts').upsert({
        author_id: MANDALI_PROMPT_AUTHOR_ID,
        mandali_id: mandaliId,
        content: chosen.text_en,
        type: 'question',
        is_pinned: true,
        mandali_prompt_id: chosen.id,
        mandali_prompt_date: promptDate,
      }, {
        onConflict: 'mandali_id,mandali_prompt_date',
        ignoreDuplicates: true,
      });
      if (insertError) throw insertError;
    }

    const { data: current, error: currentError } = await admin
      .from('posts')
      .select('id')
      .eq('mandali_id', mandaliId)
      .eq('mandali_prompt_date', promptDate)
      .single();
    if (currentError) throw currentError;

    // Rotate after today's row exists. Concurrent readers resolve to the
    // same constrained row and therefore cannot unpin each other's result.
    const { error: unpinError } = await admin
      .from('posts')
      .update({ is_pinned: false })
      .eq('mandali_id', mandaliId)
      .eq('author_id', MANDALI_PROMPT_AUTHOR_ID)
      .eq('is_pinned', true)
      .neq('id', current.id);
    if (unpinError) throw unpinError;
  } catch (err) {
    console.error(
      'mandali-data-server: ensureTodaysMandaliPrompt failed:',
      err instanceof Error ? err.message : String(err),
    );
  }
}

type SafeAuthor = Pick<Profile, 'id' | 'username' | 'avatar_url'>;

function authorRelation(authorId: string, author?: SafeAuthor): PostWithAuthor['profiles'] {
  return {
    full_name: author?.username ?? 'Seeker',
    username: author?.username ?? 'seeker',
    avatar_url: author?.avatar_url ?? null,
    sampradaya: null,
    spiritual_level: null,
    is_official: Boolean(MANDALI_PROMPT_AUTHOR_ID && authorId === MANDALI_PROMPT_AUTHOR_ID),
  };
}

function commentAuthorRelation(author?: SafeAuthor): PostCommentWithAuthor['profiles'] {
  return {
    full_name: author?.username ?? 'Seeker',
    username: author?.username ?? 'seeker',
    avatar_url: author?.avatar_url ?? null,
  };
}

async function loadSafeAuthors(ids: string[]) {
  if (ids.length === 0) return new Map<string, SafeAuthor>();
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const { data, error } = await admin
    .from('profiles')
    .select('id, username, avatar_url')
    .in('id', Array.from(new Set(ids)));
  if (error) throw error;
  const rows = (data ?? []) as unknown as SafeAuthor[];
  return new Map(rows.map((row) => [row.id, row]));
}

async function localizePromptPosts(rows: Post[], language?: string | null): Promise<Post[]> {
  const promptIds = Array.from(new Set(rows.flatMap((row) => row.mandali_prompt_id ? [row.mandali_prompt_id] : [])));
  if (promptIds.length === 0) return rows;

  try {
    const admin = createMandaliPromptAdminClient();
    const { data, error } = await admin
      .from('mandali_prompts')
      .select('id, text_en, text_hi, text_pa')
      .in('id', promptIds);
    if (error) throw error;
    const promptMap = new Map((data ?? []).map((prompt) => [prompt.id, prompt]));
    return rows.map((row) => {
      if (!row.mandali_prompt_id) return row;
      const prompt = promptMap.get(row.mandali_prompt_id);
      return prompt ? { ...row, content: localizeMandaliPrompt(prompt, language) } : row;
    });
  } catch (error) {
    console.error(
      'mandali-data-server: localizePromptPosts failed:',
      error instanceof Error ? error.message : String(error),
    );
    return rows;
  }
}

async function hydratePosts(rows: Post[], language?: string | null) {
  const localizedRows = await localizePromptPosts(rows, language);
  const authorMap = await loadSafeAuthors(rows.map((row) => row.author_id));
  return localizedRows.map((row) => ({ ...row, profiles: authorRelation(row.author_id, authorMap.get(row.author_id)) }));
}

async function hydrateComments(rows: PostComment[]) {
  const authorMap = await loadSafeAuthors(rows.map((row) => row.author_id));
  return rows.map((row) => ({
    ...row,
    // deleted_at is set but the original body is kept in the DB for
    // moderation/audit history -- it must never reach another user's
    // client, so it's blanked here rather than relying on every consumer
    // to remember to check deleted_at before rendering row.body.
    body: row.deleted_at ? '' : row.body,
    profiles: commentAuthorRelation(authorMap.get(row.author_id)),
  }));
}

export async function loadMandaliDataForUser(userId: string): Promise<MandaliData> {
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const [profileResult, safetyState] = await Promise.all([
    admin.from('profiles').select('*, mandalis(name, city, country, member_count)').eq('id', userId).single(),
    getUserSafetyState(admin, userId),
  ]);
  const { error: profileError } = profileResult;
  const profile = profileResult.data as unknown as NonNullable<MandaliProfile>;
  if (profileError) throw profileError;

  const mandaliId = profile?.mandali_id;
  if (!mandaliId) {
    return { profile: profile as MandaliProfile, posts: [], comments: [], rsvps: [], members: [], blendedPosts: [] };
  }

  after(() => ensureTodaysMandaliPrompt(mandaliId));

  const [{ data: postRows, error: postsError }, { data: memberRows, error: membersError }] = await Promise.all([
    admin
      .from('posts')
      .select('*')
      .eq('mandali_id', mandaliId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(30),
    admin.from('profiles').select('id, username, avatar_url, seva_score').eq('mandali_id', mandaliId).order('seva_score', { ascending: false }).limit(50),
  ]);
  if (postsError) throw postsError;
  if (membersError) throw membersError;

  const filteredPostRows = filterAuthoredItems((postRows ?? []) as Post[], 'mandali_post', safetyState);
  const members = filterProfileRows((memberRows ?? []) as MandaliPublicIdentity[], safetyState);
  const needsBlend = members.length < BLEND_THRESHOLD;

  const { data: blendedRows, error: blendError } = await (needsBlend
      ? admin.from('posts').select('*').neq('mandali_id', mandaliId).is('mandali_prompt_id', null).order('created_at', { ascending: false }).limit(15)
      : Promise.resolve({ data: [] as Post[], error: null }));
  if (blendError) throw blendError;

  const safeBlendedRows = filterAuthoredItems((blendedRows ?? []) as Post[], 'mandali_post', safetyState);
  const postIds = [...filteredPostRows, ...safeBlendedRows].map((post) => post.id);
  const [{ data: commentRows, error: commentsError }, { data: rsvpRows, error: rsvpsError }] = await Promise.all([
    postIds.length
      ? admin.from('post_comments').select('*').in('post_id', postIds).order('created_at', { ascending: true })
      : Promise.resolve({ data: [] as PostComment[], error: null }),
    postIds.length
      ? admin.from('event_rsvps').select('id, post_id, user_id, status, created_at, updated_at').in('post_id', postIds)
      : Promise.resolve({ data: [] as EventRsvp[], error: null }),
  ]);
  if (commentsError) throw commentsError;
  if (rsvpsError) throw rsvpsError;
  const [posts, comments, blendedPosts] = await Promise.all([
    hydratePosts(filteredPostRows, profile.app_language),
    hydrateComments(((commentRows ?? []) as PostComment[]).filter((c) => !safetyState.excludedAuthorIds.has(c.author_id))),
    hydratePosts(safeBlendedRows, profile.app_language),
  ]);

  return {
    profile: profile as MandaliProfile,
    posts,
    comments,
    rsvps: (rsvpRows ?? []) as EventRsvp[],
    members,
    blendedPosts,
  };
}

// ── Keyset-paginated feed page ───────────────────────────────────────────
//
// Distinct from loadMandaliDataForUser above (kept as-is for the web SSR
// page and its default, non-cursor client refetch). This is the opt-in
// contract used by /api/mandali/feed when called with ?cursor/?limit --
// currently that's the native client. See the Home/Mandali performance
// review this was built for: bounded page size, comment previews instead
// of every comment, viewer reaction inlined, safety exclusions pushed into
// the query instead of filtered out after the fact (so a returned page is
// actually the size it claims to be).

/**
 * Applies the same author-exclusion (blocked/muted) and hidden-content
 * exclusion that filterAuthoredItems/filterProfileRows apply in-memory
 * elsewhere in this file, but as SQL predicates -- so a paginated page
 * comes back with (up to) exactly `limit` rows instead of shrinking after
 * an in-memory filter drops some of them.
 */
function applySafetyExclusions<T extends { eq: Function; not: Function }>(
  query: T,
  safetyState: UserSafetyState,
  contentType: 'mandali_post',
): T {
  let next = query;
  if (safetyState.excludedAuthorIds.size > 0) {
    next = next.not('author_id', 'in', formatIdListLiteral(Array.from(safetyState.excludedAuthorIds))) as T;
  }
  const hiddenIds = safetyState.hiddenRows
    .filter((row) => row.content_type === contentType)
    .map((row) => row.content_id);
  if (hiddenIds.length > 0) {
    next = next.not('id', 'in', formatIdListLiteral(hiddenIds)) as T;
  }
  return next;
}

async function loadViewerReactions(admin: ReturnType<typeof createAdminClient>, userId: string, postIds: string[]) {
  if (postIds.length === 0) return new Map<string, string>();
  const { data, error } = await admin
    .from('post_upvotes')
    .select('post_id, reaction_type')
    .eq('user_id', userId)
    .in('post_id', postIds);
  if (error) throw error;
  return new Map((data ?? []).map((row: any) => [row.post_id as string, row.reaction_type as string]));
}

/**
 * Preview bodies only -- the count itself comes from posts.comment_count
 * (maintained by the existing sync_post_comment_count trigger on every
 * post_comments insert/delete, replies included), not recomputed here.
 * That trigger-maintained column is already in `rows` from the `posts`
 * select('*') this feeds into, so there's no need to duplicate the count
 * logic in the RPC that fetches the preview bodies.
 */
async function loadCommentPreviews(
  admin: ReturnType<typeof createAdminClient>,
  postIds: string[],
  excludedAuthorIds?: Set<string>,
  hiddenContentKeys?: Set<string>,
) {
  const empty = new Map<string, MandaliCommentPreview[]>();
  if (postIds.length === 0) return empty;

  // `admin` is typed via the hand-maintained Database type (see
  // types/database.ts), which -- like its existing Views/Enums entries --
  // doesn't run through a full `supabase gen types` regen. The cast here is
  // scoped to this one RPC call; the Args/Returns shape is asserted against
  // MandaliCommentPreview et al. immediately below, so this doesn't weaken
  // the actual data-shape checking, just the generic Function-name lookup.
  const { data, error } = await (admin.rpc as any)('get_post_comment_previews', {
    p_post_ids: postIds,
    p_preview_count: COMMENT_PREVIEW_COUNT,
  });
  if (error) throw error;

  const rows = (data ?? []) as Array<{
    post_id: string;
    id: string;
    author_id: string;
    body: string;
    created_at: string;
    deleted_at: string | null;
  }>;

  const visibleRows = rows.filter((row) => {
    if (excludedAuthorIds && excludedAuthorIds.has(row.author_id)) return false;
    if (hiddenContentKeys && hiddenContentKeys.has(`mandali_comment:${row.id}`)) return false;
    return true;
  });

  const authorMap = await loadSafeAuthors(visibleRows.map((row) => row.author_id));
  const byPost = new Map<string, MandaliCommentPreview[]>();
  for (const row of visibleRows) {
    const entry = byPost.get(row.post_id) ?? [];
    entry.push({
      id: row.id,
      author_id: row.author_id,
      // Same rule as hydrateComments: a soft-deleted body never reaches
      // another user's client, even in a preview.
      body: row.deleted_at ? '' : row.body,
      created_at: row.created_at,
      deleted_at: row.deleted_at,
      profiles: commentAuthorRelation(authorMap.get(row.author_id)),
    });
    byPost.set(row.post_id, entry);
  }
  return byPost;
}

async function loadPostPolls(
  _admin: ReturnType<typeof createAdminClient>,
  userId: string,
  postIds: string[],
  language?: string | null
): Promise<Map<string, MandaliPoll>> {
  const result = new Map<string, MandaliPoll>();
  if (postIds.length === 0) return result;

  const pollAdmin = createMandaliPromptAdminClient();
  const { data: polls, error: pollError } = await (pollAdmin as any)
    .from('post_polls')
    .select('id, post_id, question, post_poll_options(id, text_en, text_hi, text_pa, order_index, vote_count)')
    .in('post_id', postIds);
  if (pollError || !polls || polls.length === 0) return result;

  const pollIds = (polls as Array<{ id: string }>).map((p) => p.id);
  const { data: userVotes } = await (pollAdmin as any)
    .from('post_poll_votes')
    .select('poll_id, option_id')
    .eq('user_id', userId)
    .in('poll_id', pollIds);
  const userVoteMap = new Map((userVotes ?? []).map((v: any) => [v.poll_id as string, v.option_id as string]));

  for (const p of (polls as Array<{ id: string; post_id: string; question: string; post_poll_options?: any[] }>)) {
    const rawOptions = ((p as any).post_poll_options ?? []) as Array<any>;
    rawOptions.sort((a, b) => a.order_index - b.order_index);
    const totalVotes = rawOptions.reduce((sum, opt) => sum + (opt.vote_count ?? 0), 0);
    const options = rawOptions.map((opt) => {
      let text = opt.text_en;
      if (language === 'hi' && opt.text_hi?.trim()) text = opt.text_hi.trim();
      else if (language === 'pa' && opt.text_pa?.trim()) text = opt.text_pa.trim();
      const voteCount = opt.vote_count ?? 0;
      const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
      return { id: opt.id, text, voteCount, percentage };
    });
    result.set(p.post_id, {
      id: p.id,
      question: p.question,
      totalVotes,
      userVotedOptionId: (userVoteMap.get(p.id) as string | undefined) ?? null,
      options,
    });
  }
  return result;
}

async function hydrateFeedPosts(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  rows: Post[],
  language?: string | null,
  excludedAuthorIds?: Set<string>,
  hiddenContentKeys?: Set<string>,
): Promise<MandaliFeedPost[]> {
  if (rows.length === 0) return [];
  const postIds = rows.map((row) => row.id);
  const [hydrated, reactions, commentData, polls] = await Promise.all([
    hydratePosts(rows, language),
    loadViewerReactions(admin, userId, postIds),
    loadCommentPreviews(admin, postIds, excludedAuthorIds, hiddenContentKeys),
    loadPostPolls(admin, userId, postIds, language),
  ]);
  return hydrated.map((post) => ({
    ...post,
    viewerReaction: reactions.get(post.id) ?? null,
    commentPreview: commentData.get(post.id) ?? [],
    poll: polls.get(post.id) ?? null,
  }));
}

/**
 * Full comment thread (root + replies) for one post -- the "expand" path
 * that `/api/mandali/feed`'s paginated DTO defers to instead of shipping
 * every comment for every post upfront. Applies the same author exclusion
 * as posts/members; comments have no separate hide mechanism of their own
 * (SAFETY_CONTENT_LABELS only covers mandali_post and ai_chat_response),
 * so a blocked/muted author's comments are excluded here even though the
 * legacy loadMandaliDataForUser path never filtered comments at all.
 */
export type PostCommentsPage = {
  comments: PostCommentWithAuthor[];
  nextCursor: string | null;
};

/**
 * Bounded, keyset-paginated comment thread for one post -- was previously
 * a single unbounded `select('*')` (no limit at all), meaning a post with
 * a large thread paid for every comment on every "expand" tap, and a
 * realtime new-comment event that re-fetched the thread (see
 * loadSingleComment below for why that no longer happens) paid the same
 * unbounded cost. Splits into two parts, same pattern
 * loadMandaliFeedPage uses for its pinned-prompt post:
 *
 * - Highlighted comments: rare, always shown in full, not part of the
 *   cursor's keyset (fetched only on the first page -- re-including them
 *   on a later page would duplicate them, same reasoning as the feed's
 *   pinned post).
 * - Everything else: ascending keyset pagination on (created_at, id),
 *   reusing the feed's cursor codec (it is a generic (createdAt, id)
 *   tuple encoder, not feed-specific despite the name).
 */
export async function loadPostComments(
  userId: string,
  postId: string,
  { cursor, limit }: { cursor?: string | null; limit?: number } = {},
): Promise<PostCommentsPage> {
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const safetyState = await getUserSafetyState(admin, userId);
  const pageSize = Math.min(Math.max(limit ?? COMMENT_PAGE_DEFAULT_LIMIT, 1), COMMENT_PAGE_MAX_LIMIT);
  const decodedCursor = cursor ? decodeFeedCursor(cursor) : null;
  const isFirstPage = !decodedCursor;

  const highlightedPromise = isFirstPage
    ? admin
        .from('post_comments')
        .select('*')
        .eq('post_id', postId)
        .eq('is_highlighted', true)
        .order('created_at', { ascending: true })
        .limit(COMMENT_HIGHLIGHTED_CAP)
    : Promise.resolve({ data: [] as PostComment[], error: null });

  let regularQuery = admin
    .from('post_comments')
    .select('*')
    .eq('post_id', postId)
    .eq('is_highlighted', false)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (decodedCursor) {
    // Ascending keyset predicate for (created_at, id) > (cursor.createdAt,
    // cursor.id) -- the thread reads oldest-first, unlike the feed's
    // newest-first descending cursor, so this is the mirror-image
    // comparison of loadMandaliFeedPage's `.lt.`/`.lt.` predicate.
    regularQuery = regularQuery.or(
      `created_at.gt.${decodedCursor.createdAt},and(created_at.eq.${decodedCursor.createdAt},id.gt.${decodedCursor.id})`,
    );
  }
  // Fetch one extra row to know whether a next page exists without a
  // separate count query -- same trick loadMandaliFeedPage uses.
  regularQuery = regularQuery.limit(pageSize + 1);

  const [{ data: highlightedRows, error: highlightedError }, { data: regularRows, error: regularError }] =
    await Promise.all([highlightedPromise, regularQuery]);
  if (highlightedError) throw highlightedError;
  if (regularError) throw regularError;

  const allRegular = (regularRows ?? []) as PostComment[];
  const hasMore = allRegular.length > pageSize;
  const pageRegular = hasMore ? allRegular.slice(0, pageSize) : allRegular;
  const lastRow = pageRegular[pageRegular.length - 1];
  const nextCursor = hasMore && lastRow ? encodeFeedCursor(lastRow.created_at, lastRow.id) : null;

  const combinedRows = [...((highlightedRows ?? []) as PostComment[]), ...pageRegular];
  const visibleRows = filterAuthoredItems(combinedRows, 'mandali_comment', safetyState);
  const comments = await hydrateComments(visibleRows);
  return { comments, nextCursor };
}

/**
 * Looks up exactly one comment, author-hydrated and safety-filtered the
 * same way loadPostComments' rows are. Exists so a realtime INSERT event
 * (see app/(tabs)/mandali.tsx's handleCommentRealtimeChange) can enrich
 * the one new comment it actually needs instead of re-fetching the whole
 * thread just to find it -- the fix for the "realtime events refetch the
 * entire thread" gap. Returns null for a genuinely missing comment or one
 * filtered out by the viewer's safety state (blocked/hidden), which the
 * caller must treat as "nothing to add," not an error.
 */
export async function loadSingleComment(
  userId: string,
  postId: string,
  commentId: string,
): Promise<PostCommentWithAuthor | null> {
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const safetyState = await getUserSafetyState(admin, userId);

  const { data, error } = await admin
    .from('post_comments')
    .select('*')
    .eq('id', commentId)
    .eq('post_id', postId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const [visible] = filterAuthoredItems([data as PostComment], 'mandali_comment', safetyState);
  if (!visible) return null;

  const [hydrated] = await hydrateComments([visible]);
  return hydrated ?? null;
}

export async function loadMandaliFeedPage(
  userId: string,
  { cursor, limit }: { cursor?: string | null; limit?: number } = {},
): Promise<MandaliFeedPage> {
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const pageSize = Math.min(Math.max(limit ?? FEED_PAGE_DEFAULT_LIMIT, 1), FEED_PAGE_MAX_LIMIT);
  const decodedCursor = cursor ? decodeFeedCursor(cursor) : null;
  const isFirstPage = !decodedCursor;

  const [profileResult, safetyState] = await Promise.all([
    admin.from('profiles').select('*, mandalis(name, city, country, member_count)').eq('id', userId).single(),
    getUserSafetyState(admin, userId),
  ]);
  const { error: profileError } = profileResult;
  const profile = profileResult.data as unknown as NonNullable<MandaliProfile>;
  if (profileError) throw profileError;

  const mandaliId = profile?.mandali_id;
  if (!mandaliId) {
    return { schemaVersion: 1, profile: profile as MandaliProfile, posts: [], blendedPosts: [], members: [], rsvps: [], nextCursor: null };
  }

  if (isFirstPage) {
    after(() => ensureTodaysMandaliPrompt(mandaliId));
  }

  let postsQuery = admin
    .from('posts')
    .select('*')
    .eq('mandali_id', mandaliId)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });
  postsQuery = applySafetyExclusions(postsQuery as any, safetyState, 'mandali_post');
  if (!isFirstPage) {
    // The (at most one) pinned prompt post only ever surfaces on page 1 --
    // excluding it here keeps the (created_at, id) keyset predicate below
    // valid. Without this, a pinned row sorts before newer non-pinned rows
    // despite an older created_at, which the plain created_at/id comparison
    // can't express and would silently corrupt pagination.
    postsQuery = postsQuery.eq('is_pinned', false);
  }
  if (decodedCursor) {
    // Keyset predicate for (created_at, id) < (cursor.createdAt, cursor.id),
    // expressed as PostgREST `.or()` since the JS client has no direct
    // row-value comparison: strictly older, OR same instant with a
    // strictly smaller id (the deterministic tie-break the plain
    // created_at-only index couldn't give us).
    postsQuery = postsQuery.or(
      `created_at.lt.${decodedCursor.createdAt},and(created_at.eq.${decodedCursor.createdAt},id.lt.${decodedCursor.id})`
    );
  }
  // Fetch one extra row to know whether a next page exists without a
  // separate count query.
  const [
    { data: postRows, error: postsError },
    { data: memberRows, error: membersError },
  ] = await Promise.all([
    postsQuery.limit(pageSize + 1),
    admin
      .from('profiles')
      .select('id, username, avatar_url, seva_score')
      .eq('mandali_id', mandaliId)
      .order('seva_score', { ascending: false })
      .limit(50),
  ]);
  if (postsError) throw postsError;
  if (membersError) throw membersError;

  const allRows = (postRows ?? []) as Post[];
  const hasMore = allRows.length > pageSize;
  const pageRows = hasMore ? allRows.slice(0, pageSize) : allRows;
  const lastRow = pageRows[pageRows.length - 1];
  const nextCursor = hasMore && lastRow ? encodeFeedCursor(lastRow.created_at, lastRow.id) : null;

  const postIdsForRsvp = pageRows.map((row) => row.id);
  const [posts, rsvpResult] = await Promise.all([
    hydrateFeedPosts(admin, userId, pageRows, profile.app_language, safetyState.excludedAuthorIds, safetyState.hiddenContentKeys),
    postIdsForRsvp.length
      ? admin.from('event_rsvps').select('id, post_id, user_id, status, created_at, updated_at').in('post_id', postIdsForRsvp)
      : Promise.resolve({ data: [] as EventRsvp[], error: null }),
  ]);
  const members = filterProfileRows((memberRows ?? []) as MandaliPublicIdentity[], safetyState);
  const needsBlend = members.length < BLEND_THRESHOLD;

  let blendedPosts: MandaliFeedPost[] = [];
  if (isFirstPage && needsBlend) {
    let blendedQuery = admin.from('posts').select('*').neq('mandali_id', mandaliId).is('mandali_prompt_id', null).order('created_at', { ascending: false });
    blendedQuery = applySafetyExclusions(blendedQuery as any, safetyState, 'mandali_post');
    const { data: blendedRows, error: blendError } = await blendedQuery.limit(15);
    if (blendError) throw blendError;
    blendedPosts = await hydrateFeedPosts(admin, userId, (blendedRows ?? []) as Post[], profile.app_language, safetyState.excludedAuthorIds, safetyState.hiddenContentKeys);
  }

  if (rsvpResult.error) throw rsvpResult.error;

  return {
    schemaVersion: 1,
    profile: profile as MandaliProfile,
    posts,
    blendedPosts,
    members,
    rsvps: (rsvpResult.data ?? []) as EventRsvp[],
    nextCursor,
  };
}

export type MandaliNotificationTarget =
  | { kind: 'post'; post: MandaliFeedPost; comment: PostCommentWithAuthor | null }
  | { kind: 'request'; request: {
    id: string; requester_id: string; recipient_id: string; status: string; created_at: string;
    /** The other person in the request, whichever side the viewer is on (public username only). */
    counterparty: { full_name: string; username: string; avatar_url: string | null } | null;
  } };

/** A notification is a locator, never an authorization grant. Re-check current access on every open. */
export async function loadMandaliNotificationTarget(
  userId: string,
  target: { postId: string; commentId?: string } | { requestId: string },
): Promise<MandaliNotificationTarget | null> {
  const admin = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
  const [profileResult, safety] = await Promise.all([
    admin.from('profiles').select('mandali_id, app_language, is_banned, is_deleting').eq('id', userId).maybeSingle(),
    getUserSafetyState(admin, userId),
  ]);
  if (profileResult.error) throw profileResult.error;
  const profile = profileResult.data as unknown as {
    mandali_id: string | null; app_language: string | null; is_banned: boolean; is_deleting: boolean;
  } | null;
  if (!profile || profile.is_banned || profile.is_deleting) return null;

  if ('requestId' in target) {
    const { data, error } = await admin.from('mandali_connections')
      .select('id, requester_id, recipient_id, status, created_at')
      .eq('id', target.requestId)
      .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`).maybeSingle();
    if (error) throw error;
    const request = data as unknown as {
      id: string; requester_id: string; recipient_id: string; status: string; created_at: string;
    } | null;
    if (!request) return null;
    const otherId = request.requester_id === userId ? request.recipient_id : request.requester_id;
    if (safety.excludedAuthorIds.has(otherId)) return null;
    const identities = await loadSafeAuthors([otherId]);
    const identity = identities.get(otherId);
    return { kind: 'request', request: { ...request, counterparty: identity ? {
      full_name: identity.username, username: identity.username, avatar_url: identity.avatar_url,
    } : null } };
  }

  if (!profile.mandali_id) return null;
  const { data, error } = await admin.from('posts').select('*')
    .eq('id', target.postId).eq('mandali_id', profile.mandali_id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [visible] = filterAuthoredItems([data as Post], 'mandali_post', safety);
  if (!visible) return null;
  let comment: PostCommentWithAuthor | null = null;
  if (target.commentId) {
    const result = await admin.from('post_comments').select('*')
      .eq('id', target.commentId).eq('post_id', target.postId).is('deleted_at', null).maybeSingle();
    if (result.error) throw result.error;
    if (!result.data) return null;
    const [visibleComment] = filterAuthoredItems([result.data as PostComment], 'mandali_comment', safety);
    if (!visibleComment) return null;
    [comment] = await hydrateComments([visibleComment]);
  }
  const [post] = await hydrateFeedPosts(admin, userId, [visible], profile.app_language,
    safety.excludedAuthorIds, safety.hiddenContentKeys);
  return { kind: 'post', post, comment };
}
