import { getSupabaseAdmin } from '@/lib/supabase-admin';

/**
 * Grava evento de auditoria vinculado ao colaborador.
 * @param {{
 *  colaboradorId?: string | null,
 *  usuarioRhId?: string | null,
 *  acao: string,
 *  detalhes?: Record<string, unknown>,
 *  ip?: string | null,
 *  userAgent?: string | null
 * }} payload
 */
export async function logAuditoria(payload) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('logs_auditoria').insert({
    colaborador_id: payload.colaboradorId || null,
    usuario_rh_id: payload.usuarioRhId || null,
    acao: payload.acao,
    detalhes: payload.detalhes || {},
    ip: payload.ip || null,
    user_agent: payload.userAgent || null,
  });

  if (error) {
    console.error('Falha ao gravar auditoria:', error.message);
  }
}

/**
 * @param {Request} request
 */
export function getRequestMeta(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || null;
  const userAgent = request.headers.get('user-agent');
  return { ip, userAgent };
}
