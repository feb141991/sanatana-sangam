import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export async function getKulPageData() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, username, avatar_url, active_symbol_id, kul_id, tradition, sampradaya, shloka_streak, spiritual_level, karma_points, weekly_seva')
    .eq('id', user.id)
    .single();

  let kulId = profile?.kul_id ?? null;
  
  // AUTO-RECOVER: If profile.kul_id is missing, check if the user is a member of any Kul.
  // We use the service role here because the RLS policy for kul_members_select
  // requires profiles.kul_id to be set (auth_kul_id()), which creates a catch-22.
  if (!kulId) {
    const { createServiceRoleSupabaseClient } = await import('@/lib/admin');
    const adminSupabase = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
    
    const { data: membership } = await adminSupabase
      .from('kul_members')
      .select('kul_id')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();
    
    if (membership?.kul_id) {
      kulId = membership.kul_id;
      // Proactively fix the profile link in the background (SECURITY DEFINER)
      supabase.rpc('repair_kul_membership').then(() => {});
    }
  }

  let kul = null;
  let members: any[] = [];
  let tasks: any[] = [];
  let messages: any[] = [];
  let familyMembers: any[] = [];
  let kulEvents: any[] = [];
  let myRole: 'guardian' | 'sadhak' = 'sadhak';

  if (kulId) {
    const { createServiceRoleSupabaseClient } = await import('@/lib/admin');
    const adminSupabase = createServiceRoleSupabaseClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });

    const [kulRes, membersRes, tasksRes, msgsRes, familyRes, eventsRes] = await Promise.all([
      adminSupabase.from('kuls').select('id, name, invite_code, avatar_emoji, cover_url, created_by, created_at').eq('id', kulId).maybeSingle(),
      adminSupabase.from('kul_members')
        .select('id, role, joined_at, user_id, profiles!kul_members_user_id_fkey(id, full_name, username, avatar_url, active_symbol_id, tradition, sampradaya, shloka_streak, spiritual_level, bio, city, country, home_town, gotra, kul_devata, karma_points, weekly_seva)')
        .eq('kul_id', kulId),
      adminSupabase.from('kul_tasks')
        .select('*, assigned_by_profile:profiles!kul_tasks_assigned_by_fkey(full_name, username), assigned_to_profile:profiles!kul_tasks_assigned_to_fkey(full_name, username, avatar_url)')
        .eq('kul_id', kulId)
        .order('created_at', { ascending: false }),
      adminSupabase.from('kul_messages')
        .select('*, profiles!kul_messages_sender_id_fkey(full_name, username, avatar_url)')
        .eq('kul_id', kulId)
        .order('created_at', { ascending: false })
        .limit(60),
      adminSupabase.from('kul_family_members')
        .select('id, kul_id, name, role, gender, birth_year, birth_date, birth_place, death_year, death_date, marriage_date, parent_id, spouse_id, linked_user_id, notes, photo_url, is_alive, generation, display_order')
        .eq('kul_id', kulId)
        .order('generation', { ascending: true })
        .order('display_order', { ascending: true }),
      adminSupabase.from('kul_events')
        .select('*, member:kul_family_members(name, role)')
        .eq('kul_id', kulId)
        .order('event_date', { ascending: true }),
    ]);

    if (kulRes.data) {
      kul = kulRes.data;
      members = (membersRes.data ?? []).map((m: any) => ({
        ...m,
        profiles: Array.isArray(m.profiles) ? (m.profiles[0] ?? null) : (m.profiles ?? null)
      }));
      tasks = tasksRes.data ?? [];
      messages = (msgsRes.data ?? []).reverse();
      familyMembers = familyRes.data ?? [];
      kulEvents = eventsRes.data ?? [];

      const myMembership = members.find((m: any) => m.user_id === user.id);
      if (myMembership?.role === 'guardian') myRole = 'guardian';
    }
  }

  let memberActivity: {
    user_id: string;
    japa_done: boolean;
    nitya_done: boolean;
    pathshala_done: boolean;
    quiz_done: boolean;
    dharmveer_done: boolean;
    streak_count: number | null;
  }[] = [];

  if (members.length > 0) {
    const memberIds = members.map((m: any) => m.user_id).filter(Boolean);
    if (memberIds.length > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: activityRows } = await supabase
        .from('daily_sadhana')
        .select('user_id, japa_done, nitya_done, pathshala_done, quiz_done, dharmveer_done, streak_count')
        .in('user_id', memberIds)
        .eq('date', today);
      memberActivity = activityRows ?? [];
    }
  }

  return {
    userId: user.id,
    userName: profile?.full_name ?? profile?.username ?? 'Sanatani',
    userProfile: profile,
    kul,
    members,
    tasks,
    messages,
    familyMembers,
    kulEvents,
    myRole,
    memberActivity,
  };
}

export type KulPageData = Awaited<ReturnType<typeof getKulPageData>>;
