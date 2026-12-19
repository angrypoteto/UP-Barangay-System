import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@barangay/shared';

/**
 * The subset of a profile that is safe to show to any signed-in resident:
 * who wrote something, and whether they are staff. No contact details.
 */
export interface PublicProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: Database['public']['Enums']['user_role'];
  is_verified: boolean;
}

type Client = SupabaseClient<Database>;

/**
 * Resolves display names and avatars for a set of authors.
 *
 * Feeds used to embed `author:user_profiles(...)` directly, which only worked
 * because every signed-in resident could read every other resident's entire
 * profile row -- email, mobile number, birthdate and address included. Row
 * access is now limited to your own profile plus staff, so author details come
 * from `get_public_profiles`, a SECURITY DEFINER function that returns display
 * fields and nothing else.
 *
 * Returns a map keyed by profile id. Ids that no longer exist are simply
 * absent, so callers should fall back to a placeholder name.
 */
export async function fetchPublicProfiles(
  supabase: Client,
  ids: Array<string | null | undefined>
): Promise<Map<string, PublicProfile>> {
  const unique = Array.from(
    new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))
  );

  const byId = new Map<string, PublicProfile>();
  if (unique.length === 0) return byId;

  const { data, error } = await supabase.rpc('get_public_profiles', {
    profile_ids: unique,
  });

  if (error) {
    // Non-fatal: the caller renders placeholder authors rather than an error
    // page, which is a better outcome than an empty feed.
    console.error('Could not load author profiles:', error.message);
    return byId;
  }

  for (const row of data ?? []) {
    byId.set(row.id, row);
  }

  return byId;
}

/** Convenience for the common `author: { name, avatar }` shape the feeds use. */
export function authorFrom(
  profiles: Map<string, PublicProfile>,
  id: string | null | undefined,
  fallbackName = 'Resident'
) {
  const profile = id ? profiles.get(id) : undefined;
  return {
    id: id ?? '',
    full_name: profile?.full_name ?? fallbackName,
    avatar_url: profile?.avatar_url ?? null,
    role: profile?.role ?? ('USER' as const),
    is_verified: profile?.is_verified ?? false,
  };
}
