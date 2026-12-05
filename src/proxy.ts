import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { decrypt } from '@/lib/auth';
import { isCrossOrigin } from '@/lib/request-guards';
import { logAudit } from '@/lib/audit';

const protectedRoutes = ['/'];
// Frequent or read-only POSTs, and the console which logs its own command
const unaudited = ['/api/fs/read', '/api/fs/list', '/api/ui-state', '/api/console'];

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const changesState = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);

  // Applies to /api/auth too, so another page cannot log you in or out
  if (changesState && isCrossOrigin(request.headers)) {
    return NextResponse.json({ error: 'Cross-origin request refused' }, { status: 403 });
  }
  
  // Exclude login and auth APIs from protection
  if (pathname === '/login' || pathname.startsWith('/api/auth') || pathname.startsWith('/_next') || pathname === '/favicon.ico') {
    return NextResponse.next();
  }

  // Check if route is protected (UI or generic API)
  const isProtectedRoute = protectedRoutes.includes(pathname) || pathname.startsWith('/api/');

  if (isProtectedRoute) {
    const session = request.cookies.get('session')?.value;
    
    if (!session) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }
    
    try {
      await decrypt(session);
      if (changesState && !unaudited.includes(pathname)) {
        logAudit('request', 'admin', request.headers.get('x-forwarded-for') || 'unknown', { method: request.method, path: pathname });
      }
      return NextResponse.next();
    } catch (e) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
