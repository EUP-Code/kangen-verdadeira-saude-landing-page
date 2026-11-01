import { NextResponse } from 'next/server';
import { attachAuthCookie, getSession, jsonError, signToken } from '@/lib/auth';
import { logAuditoria, getRequestMeta } from '@/lib/audit';
import { getPendenciasColaborador, isOnboardingCompleto } from '@/lib/onboarding';
import { requireColaborador } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { toPublicColaborador } from '@/lib/colaboradores';

/**
 * Retorna o estado do onboarding do colaborador autenticado.
 */
export async function GET() {
  const session = await getSession();
  const denied = requireColaborador(session);
  if (denied) return denied;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .select('id, nome_completo, email_corporativo, aceite_sala_segura, aceite_codigo_conduta, aceite_saude_bem_estar, assinatura_digital_url, tipo_assinatura, nome_assinatura, data_aceite_termos')
    .eq('id', session.id)
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  if (!data) return jsonError('Colaborador não encontrado.', 404);

  const pendencias = await getPendenciasColaborador(supabase, session.id);

  return NextResponse.json({
    item: toPublicColaborador(data),
    onboarding_completo: isOnboardingCompleto(data, pendencias),
    pendencias,
  });
}

/**
 * Conclui aceites + assinatura eletrônica no primeiro acesso.
 * @param {Request} request
 */
export async function POST(request) {
  const session = await getSession();
  const denied = requireColaborador(session);
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  if (!body) return jsonError('Payload inválido.');

  const aceiteSala = Boolean(body.aceite_sala_segura);
  const aceiteCodigo = Boolean(body.aceite_codigo_conduta);
  const aceiteSaude = Boolean(body.aceite_saude_bem_estar);
  const assinaturaUrl = String(body.assinatura_digital_url || '').trim();
  const tipoAssinatura = body.tipo_assinatura === 'digitada' ? 'digitada' : 'desenho';
  const nomeAssinatura = String(body.nome_assinatura || '').trim();
  const concordanciaJuridica = Boolean(body.concordancia_juridica);

  if (!aceiteSala || !aceiteCodigo || !aceiteSaude) {
    return jsonError('Todos os termos são obrigatórios.');
  }
  if (!assinaturaUrl) return jsonError('A assinatura eletrônica é obrigatória.');
  if (!nomeAssinatura) return jsonError('Informe o nome completo para validar a assinatura.');
  if (!concordanciaJuridica) {
    return jsonError('É necessário declarar a validade jurídica da assinatura.');
  }

  const { ip, userAgent } = getRequestMeta(request);
  const dataAceite = new Date().toISOString();

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .update({
      aceite_sala_segura: true,
      aceite_codigo_conduta: true,
      aceite_saude_bem_estar: true,
      assinatura_digital_url: assinaturaUrl,
      tipo_assinatura: tipoAssinatura,
      nome_assinatura: nomeAssinatura,
      data_aceite_termos: dataAceite,
      ip_aceite: ip,
      user_agent_aceite: userAgent,
    })
    .eq('id', session.id)
    .select()
    .single();

  if (error) return jsonError(error.message, 400);

  await logAuditoria({
    colaboradorId: session.id,
    acao: 'ONBOARDING_CONCLUIDO',
    detalhes: {
      tipo_assinatura: tipoAssinatura,
      nome_assinatura: nomeAssinatura,
      termos: ['sala_segura', 'codigo_conduta', 'saude_bem_estar'],
      data_aceite_termos: dataAceite,
    },
    ip,
    userAgent,
  });

  const token = await signToken({
    id: data.id,
    nome: data.nome_completo,
    email: data.email_corporativo || data.email_pessoal || session.email,
    nivel_acesso: 'COLABORADOR',
    tipo: 'COLABORADOR',
    onboarding_completo: true,
  });

  const response = NextResponse.json({
    item: toPublicColaborador(data),
    onboarding_completo: true,
  });
  return attachAuthCookie(response, token);
}
