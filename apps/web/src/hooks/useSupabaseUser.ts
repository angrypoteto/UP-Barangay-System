'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getCurrentUserProfile } from '@/lib/supabase/queries';
import type { Database } from '@barangay/shared';

/** Source the shape from the generated schema rather than a parallel hand-written type. */
type UserProfile = Database['public']['Tables']['user_profiles']['Row'];
import type { User } from '@supabase/supabase-js';
import { clearSessionCache, getSessionProfile, getSessionUser } from '@/lib/supabase/session';

interface UseSupabaseUserResult {
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useSupabaseUser(): UseSupabaseUserResult {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const fetchUserAndProfile = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Both go through the shared session cache, so several components
      // mounting at once share one auth round trip and one profile read
      // instead of each issuing their own.
      const authUser = await getSessionUser();
      setUser(authUser);
      setProfile(authUser ? await getSessionProfile() : null);
    } catch {
      setError('Failed to load user data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUserAndProfile();

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        clearSessionCache();
        await fetchUserAndProfile();
      } else if (event === 'SIGNED_OUT') {
        clearSessionCache();
        setUser(null);
        setProfile(null);
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { user, profile, isLoading, error, refetch: fetchUserAndProfile };
}
