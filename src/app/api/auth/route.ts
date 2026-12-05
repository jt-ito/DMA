import { NextResponse } from 'next/server';
import { encrypt, getSession } from '@/lib/auth';
import { revokeSessions } from '@/lib/session-version';
import { logAudit } from '@/lib/audit';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import rateLimit from '@/lib/rate-limit';

const limiter = rateLimit({ interval: 5 * 60 * 1000 });

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for') || 'unknown'; // for the log only: callers can fake it
  // One shared counter, because anything per-address can be dodged by faking the address.
  // ponytail: someone hammering the login can lock you out for 5 minutes; restarting the server clears it.
  try {
    await limiter.check(11, 'login'); // 10 attempts per 5 minutes, cleared by a successful login
  } catch {
    return NextResponse.json({ error: 'Too many login attempts. Try again in 5 minutes.' }, { status: 429 });
  }

  const { username, password } = await request.json();

  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return NextResponse.json({ error: 'Missing username or password' }, { status: 400 });
  }

  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) {
    console.error('CRITICAL: ADMIN_PASSWORD_HASH is not set. Please set it using bcrypt.');
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  // Always hash, so response time does not reveal whether the username exists
  const passwordMatches = await bcrypt.compare(password, hash);
  const expectedUsername = process.env.ADMIN_USERNAME;
  if (!passwordMatches || (expectedUsername && username !== expectedUsername)) {
    logAudit('login_failed', 'unknown', ip, {});
    return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
  }

  limiter.reset('login');
  logAudit('login', 'admin', ip, {});
  // Only the hash is stored, so a short password can only be noticed here. The launcher highlights "WARNING:" lines.
  if (password.length < 12) {
    console.warn('WARNING: Your admin password is shorter than 12 characters. Change it in the launcher settings, then restart the server.');
  }

  // Create JWT session
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  const session = await encrypt({ authenticated: true, role: 'admin', expires });

  // Save the session in a cookie
  const cookieStore = await cookies();
  cookieStore.set('session', session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    expires: expires,
    sameSite: 'lax',
    path: '/',
  });

  return NextResponse.json({ success: true });
}

export async function DELETE() {
  // Logging out ends every session, including a copied cookie. Only a valid session may do that.
  if (await getSession()) revokeSessions();
  const cookieStore = await cookies();
  cookieStore.set('session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(0), // expire immediately
    sameSite: 'lax',
    path: '/',
  });
  return NextResponse.json({ success: true });
}
