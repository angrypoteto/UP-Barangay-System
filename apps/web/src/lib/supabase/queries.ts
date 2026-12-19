import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@barangay/shared';
import type {
  UserProfileInsert,
  UserProfileUpdate,
  HouseholdMemberInsert,
  AnnouncementInsert,
  AnnouncementUpdate,
  ConcernInsert,
  ConcernUpdate,
  SuggestionInsert,
} from '@barangay/shared';

type TypedSupabaseClient = SupabaseClient<Database>;

// ─── User Profiles ────────────────────────────────────────────────────────────

export async function getCurrentUserProfile(
  supabase: TypedSupabaseClient,
  userId: string
) {
  const { data, error } = await supabase.from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single();
  return { data, error };
}

export async function getUserProfileByEmail(
  supabase: TypedSupabaseClient,
  email: string
) {
  const { data, error } = await supabase.from('user_profiles')
    .select('*')
    .eq('email', email)
    .single();
  return { data, error };
}

export async function createUserProfile(
  supabase: TypedSupabaseClient,
  profile: UserProfileInsert & { id: string }
) {
  const { data, error } = await supabase.from('user_profiles')
    .insert(profile)
    .select()
    .single();
  return { data, error };
}

export async function updateUserProfile(
  supabase: TypedSupabaseClient,
  userId: string,
  updates: UserProfileUpdate
) {
  const { data, error } = await supabase.from('user_profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select()
    .single();
  return { data, error };
}

export async function getAllUserProfiles(supabase: TypedSupabaseClient) {
  const { data, error } = await supabase.from('user_profiles')
    .select('*')
    .order('created_at', { ascending: false });
  return { data, error };
}

// ─── Household Members ────────────────────────────────────────────────────────

export async function getHouseholdMembers(
  supabase: TypedSupabaseClient,
  userId: string
) {
  const { data, error } = await supabase
    .from('family_members')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  return { data, error };
}

export async function createHouseholdMembers(
  supabase: TypedSupabaseClient,
  members: (HouseholdMemberInsert & { user_id: string })[]
) {
  if (members.length === 0) return { data: [], error: null };
  const { data, error } = await supabase
    .from('family_members')
    .insert(members)
    .select();
  return { data, error };
}

// ─── Announcements ────────────────────────────────────────────────────────────

export async function getAnnouncements(
  supabase: TypedSupabaseClient,
  options: { includeArchived?: boolean } = {}
) {
  let query = supabase
    .from('announcements')
    .select('*, user_profiles(full_name, avatar_url, role)')
    .order('created_at', { ascending: false });

  if (!options.includeArchived) {
    query = query.eq('is_archived', false);
  }

  const { data, error } = await query;
  return { data, error };
}

export async function createAnnouncement(
  supabase: TypedSupabaseClient,
  announcement: AnnouncementInsert
) {
  const { data, error } = await supabase
    .from('announcements')
    .insert(announcement)
    .select()
    .single();
  return { data, error };
}

export async function updateAnnouncement(
  supabase: TypedSupabaseClient,
  id: number,
  updates: AnnouncementUpdate
) {
  const { data, error } = await supabase
    .from('announcements')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

export async function deleteAnnouncement(
  supabase: TypedSupabaseClient,
  id: number
) {
  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', id);
  return { error };
}

export async function archiveAnnouncement(
  supabase: TypedSupabaseClient,
  id: number
) {
  return updateAnnouncement(supabase, id, { is_archived: true });
}

// ─── Concerns ─────────────────────────────────────────────────────────────────

export async function getConcernsByUser(
  supabase: TypedSupabaseClient,
  userId: string
) {
  const { data, error } = await supabase
    .from('concerns')
    .select('*')
    .eq('submitter_id', userId)
    .order('created_at', { ascending: false });
  return { data, error };
}

export async function getAllConcerns(supabase: TypedSupabaseClient) {
  const { data, error } = await supabase
    .from('concerns')
    .select('*, user_profiles(full_name, email, address_area)')
    .order('created_at', { ascending: false });
  return { data, error };
}

export async function createConcern(
  supabase: TypedSupabaseClient,
  concern: ConcernInsert & { submitter_id: string }
) {
  const { data, error } = await supabase
    .from('concerns')
    .insert(concern)
    .select()
    .single();
  return { data, error };
}

export async function updateConcern(
  supabase: TypedSupabaseClient,
  id: number,
  updates: ConcernUpdate
) {
  const { data, error } = await supabase
    .from('concerns')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

// ─── Suggestions ──────────────────────────────────────────────────────────────

export async function getSuggestions(supabase: TypedSupabaseClient) {
  const { data, error } = await supabase
    .from('suggestions')
    .select('*, user_profiles(full_name)')
    .order('created_at', { ascending: false });
  return { data, error };
}

export async function createSuggestion(
  supabase: TypedSupabaseClient,
  suggestion: SuggestionInsert & { author_id: string }
) {
  const { data, error } = await supabase
    .from('suggestions')
    .insert(suggestion)
    .select()
    .single();
  return { data, error };
}

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

export async function getDashboardStats(supabase: TypedSupabaseClient) {
  const [usersRes, concernsRes, announcementsRes, suggestionsRes] =
    await Promise.all([
      supabase.from('user_profiles').select('id, is_verified, role', { count: 'exact' }),
      supabase.from('concerns').select('id, status', { count: 'exact' }),
      supabase.from('announcements').select('id', { count: 'exact' }).eq('is_archived', false),
      supabase.from('suggestions').select('id', { count: 'exact' }),
    ]);

  const totalUsers = usersRes.count ?? 0;
  const verifiedUsers = usersRes.data?.filter((u) => u.is_verified).length ?? 0;
  const totalConcerns = concernsRes.count ?? 0;
  const openConcerns = concernsRes.data?.filter((c) => c.status === 'Submitted' || c.status === 'Under Review').length ?? 0;
  const totalAnnouncements = announcementsRes.count ?? 0;
  const totalSuggestions = suggestionsRes.count ?? 0;

  return {
    totalUsers,
    verifiedUsers,
    totalConcerns,
    openConcerns,
    totalAnnouncements,
    totalSuggestions,
  };
}
