import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { AUTH_COOKIE, TOKEN_MAX_AGE } from '@/lib/constants';

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET não configurado.');
  return new TextEncoder().encode(secret);
};

/**
 * @param {string} password
 */
export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

/**
 * @param {string} password
 * @param {string} hash
 */
export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * @typedef {{
 *  id: string,
 *  nome: string,
 *  email: string,
 *  nivel_acesso: string,
 *  tipo: 'RH' | 'COLABORADOR',
 *  onboarding_completo?: boolean
 * }} Session
 */

/**
 * @param {{
 *  id: string,
 *  nome: string,
 *  email: string,
 *  nivel_acesso: string,
 *  tipo?: 'RH' | 'COLABORADOR',
 *  onboarding_completo?: boolean
 * }} user
 */
export async function signToken(user) {
  return new SignJWT({
    nome: user.nome,
    email: user.email,
    nivel_acesso: user.nivel_acesso,
    tipo: user.tipo || 'RH',
    onboarding_completo: Boolean(user.onboarding_completo),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_MAX_AGE}s`)
    .sign(getSecret());
}

/**
 * @param {string} token
 * @returns {Promise<Session>}
 */
export async function verifyToken(token) {
  const { payload } = await jwtVerify(token, getSecret());
  const tipo = payload.tipo === 'COLABORADOR' || payload.nivel_acesso === 'COLABORADOR'
    ? 'COLABORADOR'
    : 'RH';
  return {
    id: payload.sub,
    nome: payload.nome,
    email: payload.email,
    nivel_acesso: payload.nivel_acesso,
    tipo,
    onboarding_completo: Boolean(payload.onboarding_completo),
  };
}

/**
 * Sessão a partir do cookie httpOnly.
 */
export async function getSession() {
  const token = cookies().get(AUTH_COOKIE)?.value;
  if (!token) return null;

  try {
    return await verifyToken(token);
  } catch {
    return null;
  }
}

/**
 * @param {import('next/server').NextRequest} request
 */
export async function getSessionFromRequest(request) {
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return null;

  try {
    return await verifyToken(token);
  } catch {
    return null;
  }
}

/**
 * @param {import('next/server').NextResponse} response
 * @param {string} token
 */
export function attachAuthCookie(response, token) {
  response.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TOKEN_MAX_AGE,
  });
  return response;
}

export function jsonError(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
