import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ADMIN_COOKIE_NAME, verifySessionToken } from '@/lib/auth/admin';

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const verified = verifySessionToken(sessionToken);

  // Protect /admin/* routes (except /admin/login) via HMAC signature + expiry check.
  // Full DB revocation verification is enforced in API routes & server checks via validateSession().
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    if (!verified) {
      const loginUrl = new URL('/admin/login', request.url);
      const response = NextResponse.redirect(loginUrl);
      if (sessionToken) {
        response.cookies.delete(ADMIN_COOKIE_NAME);
      }
      return response;
    }
  }

  // Only redirect away from /admin/login if the cookie holds a valid signed token
  if (pathname === '/admin/login' && verified) {
    const adminUrl = new URL('/admin', request.url);
    return NextResponse.redirect(adminUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
