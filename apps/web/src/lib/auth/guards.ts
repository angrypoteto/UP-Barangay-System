import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export type AppRole = 'USER' | 'MODERATOR' | 'ADMIN';

export interface AuthedCaller {
  userId: string;
  role: AppRole;
}

/**
 * Resolves the caller from the request cookies and checks their role.
 *
 * Returns either the caller or a ready-to-return error response, so route
 * handlers can start with:
 *
 *   const auth = await requireUser();
 *   if ('response' in auth) return auth.response;
 *
 * Route handlers must not trust a user id supplied in the request body -- it
 * is attacker-controlled. Use `auth.userId`.
 */
export async function requireUser(
  allowedRoles?: readonly AppRole[]
): Promise<AuthedCaller | { response: NextResponse }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const role = profile?.role as AppRole | undefined;

  if (!role) {
    return {
      response: NextResponse.json({ error: 'Profile not found' }, { status: 403 }),
    };
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    };
  }

  return { userId: user.id, role };
}
