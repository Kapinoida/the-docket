import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { isValidPushTrigger } from './lib/pushTrigger';
import { isValidHermesApiKey } from './lib/hermesAuth';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is not set');
}
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

const PUBLIC_ROUTES = new Set(['/login', '/api/auth/login', '/api/auth/me', '/api/widget/today']);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_ROUTES.has(pathname)) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/images/') ||
    pathname.startsWith('/icon-') ||
    pathname.startsWith('/apple-touch-icon') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.startsWith('/manifest.json') ||
    pathname.startsWith('/sw.js')
  ) {
    return NextResponse.next();
  }

  if (pathname.endsWith('.ico') || pathname.endsWith('.png') || pathname.endsWith('.svg')) {
    return NextResponse.next();
  }

  // Server-to-server push trigger. The external cron job has no user session,
  // so it authenticates with a dedicated shared secret instead. The route
  // handler validates the same credential again (defense in depth). If the
  // secret is missing or wrong this falls through to normal session auth,
  // which rejects the request with 401.
  if (
    pathname === '/api/push/send' &&
    isValidPushTrigger(request.headers, process.env.PUSH_TRIGGER_TOKEN)
  ) {
    return NextResponse.next();
  }

  // Hermes server-to-server API. Hermes runs on the same host and
  // authenticates with a dedicated shared secret.
  if (
    pathname.startsWith('/api/hermes/') &&
    isValidHermesApiKey(request.headers, process.env.HERMES_API_KEY)
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('token')?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    await jwtVerify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'the-docket',
      audience: 'the-docket',
    });
    return NextResponse.next();
  } catch {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }
}

export const config = {
  matcher: [
    // Match all routes except static files
    '/((?!_next/static|_next/image).*)',
  ],
};
