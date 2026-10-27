import { CAMPOS_FINANCEIROS } from '@/lib/constants';

export const canManageUsers = (nivel) => nivel === 'MASTER';

export const canDeleteColaborador = (nivel) => nivel === 'MASTER';

export const canCreateColaborador = (nivel) => Boolean(nivel);

export const canEditColaborador = (nivel) => Boolean(nivel);

/**
 * Remove campos financeiros quando o operador não pode alterá-los.
 * @param {string} nivel
 * @param {Record<string, unknown>} payload
 */
export function sanitizePayloadByRole(nivel, payload) {
  if (nivel === 'MASTER' || nivel === 'ADMIN') return payload;

  const sanitized = { ...payload };
  CAMPOS_FINANCEIROS.forEach((field) => {
    delete sanitized[field];
  });
  return sanitized;
}
