import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@barangay/shared';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  // Skip Supabase auth if environment variables are not configured
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protected routes configuration
  const protectedRoutes = ['/user_dashboard', '/admin_dashboard', '/moderator_dashboard', '/profile', '/concerns', '/suggestions', '/admin'];

  const isProtectedRoute = protectedRoutes.some(route =>
    request.nextUrl.pathname.startsWith(route)
  );

  const redirectTo = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = '';
    const response = NextResponse.redirect(url);
    // Carry over any refreshed auth cookies.
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  };

  if (!user && isProtectedRoute) {
    const response = redirectTo('/login');
    const url = new URL(response.headers.get('location')!);
    url.searchParams.set('redirectTo', request.nextUrl.pathname);
    response.headers.set('location', url.toString());
    return response;
  }

  if (user && isProtectedRoute) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const role = (profile as { role?: string } | null)?.role;
    const homeForRole =
      role === 'ADMIN' ? '/admin_dashboard'
      : role === 'MODERATOR' ? '/moderator_dashboard'
      : '/user_dashboard';

    // Note: /login is deliberately NOT redirected for logged-in users. The
    // dashboards' "Log out" buttons go to /login, which ends the session.

    // Each dashboard is only for its own role.
    const path = request.nextUrl.pathname;
    const allowed =
      (path.startsWith('/admin_dashboard') && role === 'ADMIN') ||
      (path.startsWith('/moderator_dashboard') && role === 'MODERATOR') ||
      (path.startsWith('/user_dashboard') && role === 'USER') ||
      !/^\/(admin|moderator|user)_dashboard/.test(path);

    if (!allowed) {
      return redirectTo(homeForRole);
    }
  }

  return supabaseResponse;
}
