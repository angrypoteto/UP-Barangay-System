'use client';

import type { User } from '@supabase/supabase-js';
import type { Database } from '@barangay/shared';
import { createClient } from './client';

/**
 * Shared, de-duplicated access to the signed-in user.
 *
 * `supabase.auth.getUser()` is a network call -- it validates the JWT against
 * the auth server rather than reading it locally. Components each called it on
 * mount, so loading one dashboard page fired it four times and re-fetched the
 * profile twice, all before anything could render.
 *
 * This keeps one in-flight promise and one cached answer, so concurrent callers
 * share a single request. The cache is cleared whenever the auth state changes,
 * which is what makes it safe: a sign-out or token refresh invalidates it
 * immediately rather than leaving a stale identity behind.
 */

let cachedUser: User | null = null;
let cachedAt = 0;
let inFlight: Promise<User | null> | null = null;
let listenerAttached = false;

/** How long a resolved user is reused. Short, because it is only meant to
 *  collapse the burst of calls that happens during a single page load. */
const TTL_MS = 30_000;

function attachInvalidation() {
  if (listenerAttached || typeof window === 'undefined') return;
  listenerAttached = true;

  createClient().auth.onAuthStateChange(() => {
    cachedUser = null;
    cachedAt = 0;
    inFlight = null;
    cachedProfile = null;
    profileFor = null;
    profileInFlight = null;
  });
}

/** Returns the signed-in user, reusing a recent result or a pending request. */
export async function getSessionUser(): Promise<User | null> {
  attachInvalidation();

  if (cachedUser && Date.now() - cachedAt < TTL_MS) return cachedUser;
  if (inFlight) return inFlight;

  inFlight = createClient()
    .auth.getUser()
    .then(({ data, error }) => {
      inFlight = null;
      if (error) {
        cachedUser = null;
        cachedAt = 0;
        return null;
      }
      cachedUser = data.user;
      cachedAt = Date.now();
      return data.user;
    })
    .catch(() => {
      inFlight = null;
      return null;
    });

  return inFlight;
}

/**
 * The signed-in user's own profile row, cached the same way.
 *
 * The dashboard layout and the page beneath it both want the display name, so
 * without this the same row was fetched twice on every navigation.
 */
type ProfileRow = Database['public']['Tables']['user_profiles']['Row'];

let cachedProfile: ProfileRow | null = null;
let profileFor: string | null = null;
let profileInFlight: Promise<ProfileRow | null> | null = null;

export async function getSessionProfile(): Promise<ProfileRow | null> {
  const user = await getSessionUser();
  if (!user) return null;

  if (cachedProfile && profileFor === user.id) return cachedProfile;
  if (profileInFlight) return profileInFlight;

  profileInFlight = Promise.resolve(
    createClient().from('user_profiles').select('*').eq('id', user.id).single()
  )
    .then(({ data }) => {
      profileInFlight = null;
      cachedProfile = data ?? null;
      profileFor = user.id;
      return cachedProfile;
    })
    .catch(() => {
      profileInFlight = null;
      return null;
    });

  return profileInFlight;
}

/** Drops the cache. Call after anything that changes who is signed in. */
export function clearSessionCache() {
  cachedUser = null;
  cachedAt = 0;
  inFlight = null;
  cachedProfile = null;
  profileFor = null;
  profileInFlight = null;
}
