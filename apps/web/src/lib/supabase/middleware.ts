import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@barangay/shared';

/** Routes that require a signed-in user, and the roles allowed to open them. */
const ROUTE_GUARDS: ReadonlyArray<{ prefix: string; roles?: readonly string[] }> = [
  { prefix: '/admin_dashboard', roles: ['ADMIN'] },
  { prefix: '/moderator_dashboard', roles: ['ADMIN', 'MODERATOR'] },
  { prefix: '/user_dashboard' },
  { prefix: '/profile' },
  { prefix: '/concerns' },
  { prefix: '/suggestions' },
  { prefix: '/admin', roles: ['ADMIN'] },
];

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];

const ROLE_HOME: Record<string, string> = {
  ADMIN: '/admin_dashboard',
  MODERATOR: '/moderator_dashboard',
  USER: '/user_dashboard',
};

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const pathname = request.nextUrl.pathname;
  const guard = ROUTE_GUARDS.find((g) => pathname.startsWith(g.prefix));
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  // Fail closed. Without Supabase credentials we cannot evaluate a session, so
  // no protected route may be served -- previously this returned `next()` and
  // silently disabled every guard below.
  if (!url || !anonKey) {
    if (guard) {
      return new NextResponse('Service unavailable: authentication is not configured.', {
        status: 503,
      });
    }
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Do not run code between createServerClient and supabase.auth.getUser().
  // A simple mistake could make it very hard to debug issues with users being
  // randomly logged out.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (guard) {
      const redirect = request.nextUrl.clone();
      redirect.pathname = '/login';
      redirect.search = '';
      redirect.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(redirect);
    }
    return supabaseResponse;
  }

  // The user's role decides both role-gated routes and where signed-in users
  // land when they revisit an auth page, so resolve it once for either case.
  let role: string | undefined;
  if (guard?.roles || isAuthRoute) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    role = profile?.role ?? undefined;
  }

  // Authorisation. Authentication alone previously satisfied every dashboard,
  // so any resident could open /admin_dashboard.
  if (guard?.roles && !(role && guard.roles.includes(role))) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = (role && ROLE_HOME[role]) ?? '/user_dashboard';
    redirect.search = '';
    return NextResponse.redirect(redirect);
  }

  if (isAuthRoute) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = (role && ROLE_HOME[role]) ?? '/user_dashboard';
    redirect.search = '';
    return NextResponse.redirect(redirect);
  }

  return supabaseResponse;
}
