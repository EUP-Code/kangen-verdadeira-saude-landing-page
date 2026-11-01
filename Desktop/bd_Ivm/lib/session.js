import { jsonError } from '@/lib/auth';

/**
 * @param {{ tipo?: string, nivel_acesso?: string } | null} session
 */
export function isRhSession(session) {
  if (!session) return false;
  if (session.tipo === 'COLABORADOR') return false;
  return ['MASTER', 'ADMIN', 'OPERADOR'].includes(session.nivel_acesso);
}

/**
 * @param {{ tipo?: string, nivel_acesso?: string } | null} session
 */
export function isColaboradorSession(session) {
  return Boolean(session && (session.tipo === 'COLABORADOR' || session.nivel_acesso === 'COLABORADOR'));
}

/**
 * @param {{ tipo?: string, onboarding_completo?: boolean } | null} session
 */
export function isOnboardingPendente(session) {
  return isColaboradorSession(session) && !session.onboarding_completo;
}

/**
 * @param {import('@/lib/auth').Session | null} session
 */
export function requireRh(session) {
  if (!session) return jsonError('Não autenticado.', 401);
  if (!isRhSession(session)) return jsonError('Acesso restrito ao RH.', 403);
  return null;
}

/**
 * @param {import('@/lib/auth').Session | null} session
 */
export function requireColaborador(session) {
  if (!session) return jsonError('Não autenticado.', 401);
  if (!isColaboradorSession(session)) return jsonError('Acesso restrito ao portal do colaborador.', 403);
  return null;
}
