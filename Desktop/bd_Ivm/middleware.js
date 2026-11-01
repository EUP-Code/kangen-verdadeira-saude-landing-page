import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { AUTH_COOKIE } from '@/lib/constants';

const PUBLIC_PATHS = ['/login', '/api/auth/login'];

const RH_PREFIXES = ['/dashboard', '/colaboradores', '/usuarios', '/informes', '/documentos'];
const COLAB_PREFIXES = ['/portal', '/onboarding'];

function isPublic(pathname) {
  if (PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return true;
  if (pathname.startsWith('/docs')) return true;
  return false;
}

function startsWithAny(pathname, prefixes) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function decodeSession(token, secret) {
  return jwtVerify(token, new TextEncoder().encode(secret)).then(({ payload }) => {
    const tipo = payload.tipo === 'COLABORADOR' || payload.nivel_acesso === 'COLABORADOR'
      ? 'COLABORADOR'
      : 'RH';
    return {
      id: payload.sub,
      nivel_acesso: payload.nivel_acesso,
      tipo,
      onboarding_completo: Boolean(payload.onboarding_completo),
    };
  }).catch(() => null);
}

/**
 * Protege rotas autenticadas validando o JWT httpOnly.
 * @param {import('next/server').NextRequest} request
 */
export async function middleware(request) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith('/_next')
    || pathname.startsWith('/logo')
    || pathname.startsWith('/docs')
    || pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const secret = process.env.JWT_SECRET;
  const session = token && secret ? await decodeSession(token, secret) : null;

  if (pathname === '/') {
    const url = request.nextUrl.clone();
    if (!session) url.pathname = '/login';
    else if (session.tipo === 'COLABORADOR') {
      url.pathname = session.onboarding_completo ? '/portal' : '/onboarding';
    } else {
      url.pathname = '/dashboard';
    }
    return NextResponse.redirect(url);
  }

  if (isPublic(pathname)) {
    if (session && pathname.startsWith('/login')) {
      const url = request.nextUrl.clone();
      url.pathname = session.tipo === 'COLABORADOR'
        ? (session.onboarding_completo ? '/portal' : '/onboarding')
        : '/dashboard';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  if (session.tipo === 'COLABORADOR') {
    if (startsWithAny(pathname, RH_PREFIXES)) {
      const url = request.nextUrl.clone();
      url.pathname = session.onboarding_completo ? '/portal' : '/onboarding';
      return NextResponse.redirect(url);
    }

    if (!session.onboarding_completo) {
      const allowedApi = pathname.startsWith('/api/auth')
        || pathname.startsWith('/api/onboarding')
        || pathname.startsWith('/api/upload');
      const allowedPage = pathname === '/onboarding' || pathname.startsWith('/onboarding/');
      if (pathname.startsWith('/api/') && !allowedApi) {
        return NextResponse.json({ error: 'Conclua o onboarding para continuar.' }, { status: 403 });
      }
      if (!pathname.startsWith('/api/') && !allowedPage) {
        const url = request.nextUrl.clone();
        url.pathname = '/onboarding';
        return NextResponse.redirect(url);
      }
    }
  }

  if (session.tipo === 'RH') {
    if (startsWithAny(pathname, COLAB_PREFIXES)) {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
  }

  if (pathname.startsWith('/usuarios') && session.nivel_acesso !== 'MASTER') {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|logo-ivm.png).*)'],
};
