import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { logAuditoria, getRequestMeta } from '@/lib/audit';
import { STATUS_DOCUMENTO } from '@/lib/constants';
import { isColaboradorSession, requireRh } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

async function getDocumentFieldSupport(supabase) {
  try {
    const { error } = await supabase
      .from('documentos_colaborador')
      .select('requer_assinatura, status_leitura, assinado_em')
      .limit(1);

    if (error) {
      const message = String(error.message || '').toLowerCase();
      const supports = {
        requer_assinatura: !message.includes('requer_assinatura'),
        status_leitura: !message.includes('status_leitura'),
        assinado_em: !message.includes('assinado_em'),
      };
      return supports;
    }

    return {
      requer_assinatura: true,
      status_leitura: true,
      assinado_em: true,
    };
  } catch {
    return { requer_assinatura: true, status_leitura: true, assinado_em: true };
  }
}

/**
 * Lista documentos: RH vê todos (filtro opcional); colaborador vê os próprios.
 */
export async function GET(request) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const { searchParams } = new URL(request.url);
  const colaboradorId = searchParams.get('colaborador_id') || '';
  const status = searchParams.get('status') || '';
  const somenteAssinados = searchParams.get('somente_assinados') === 'true';
  const grupoTipo = searchParams.get('grupo_tipo') || '';
  const grupoValor = searchParams.get('grupo_valor') || '';

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('documentos_colaborador')
    .select('*, colaboradores(nome_completo, email_corporativo)')
    .order('criado_em', { ascending: false });

  if (isColaboradorSession(session)) {
    query = query.eq('colaborador_id', session.id);
  } else if (colaboradorId) {
    query = query.eq('colaborador_id', colaboradorId);
  }

  if (status && STATUS_DOCUMENTO.includes(status)) {
    query = query.eq('status', status);
  }

  if (somenteAssinados) {
    query = query.not('assinado_em', 'is', null);
  }

  if (!isColaboradorSession(session) && grupoTipo && grupoValor) {
    const tipo = ['departamento', 'unidade_de_trabalho'].includes(grupoTipo) ? grupoTipo : 'departamento';
    const { data: grupoData, error: grupoError } = await supabase
      .from('colaboradores')
      .select('id')
      .eq(tipo, grupoValor)
      .is('data_desligamento', null);

    if (grupoError) return jsonError(grupoError.message, 400);

    const ids = (grupoData || []).map((item) => item.id);
    if (!ids.length) return NextResponse.json({ items: [] });

    query = query.in('colaborador_id', ids);
  }

  const { data, error } = await query;
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ items: data || [] });
}

/**
 * Cria solicitação ou envio de documento.
 * @param {Request} request
 */
export async function POST(request) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const body = await request.json().catch(() => null);
  const titulo = String(body?.titulo_documento || '').trim();
  const arquivoUrl = String(body?.arquivo_url || '').trim();
  const tipoDocumento = String(body?.tipo_documento || body?.tipo || 'Documento').trim() || 'Documento';
  const requerAssinatura = Boolean(body?.requer_assinatura);
  if (!titulo) return jsonError('Título do documento é obrigatório.');

  const supabase = getSupabaseAdmin();
  const fieldSupport = await getDocumentFieldSupport(supabase);
  const { ip, userAgent } = getRequestMeta(request);

  if (isColaboradorSession(session)) {
    const payload = {
      colaborador_id: session.id,
      titulo_documento: titulo,
      tipo_documento: ['Documento', 'Atestado', 'Comprovante', 'Outros'].includes(tipoDocumento)
        ? tipoDocumento
        : 'Documento',
      arquivo_url: arquivoUrl || null,
      status: 'Enviado',
      enviado_por: 'Colaborador',
      observacao: String(body?.observacao || '').trim() || null,
      requer_assinatura: Boolean(requerAssinatura),
      status_leitura: 'Pendente',
    };
    const { data, error } = await supabase
      .from('documentos_colaborador')
      .insert(payload)
      .select('*, colaboradores(nome_completo, email_corporativo)')
      .single();
    if (error) return jsonError(error.message, 400);

    await logAuditoria({
      colaboradorId: session.id,
      acao: 'DOCUMENTO_ENVIADO_COLABORADOR',
      detalhes: { titulo, documento_id: data.id },
      ip,
      userAgent,
    });
    return NextResponse.json({ item: data }, { status: 201 });
  }

  const denied = requireRh(session);
  if (denied) return denied;

  const destino = String(body?.destino || 'individual').trim().toLowerCase();
  const colaboradorId = String(body?.colaborador_id || '').trim();
  const grupoTipo = String(body?.grupo_tipo || 'departamento').trim().toLowerCase();
  const grupoValor = String(body?.grupo_valor || '').trim();

  let destinatarios = [];

  if (destino === 'todos') {
    const { data: allData, error: allError } = await supabase
      .from('colaboradores')
      .select('id')
      .is('data_desligamento', null);

    if (allError) return jsonError(allError.message, 400);
    destinatarios = (allData || []).map((item) => item.id);
  } else if (destino === 'grupo') {
    const tipo = ['departamento', 'unidade_de_trabalho'].includes(grupoTipo) ? grupoTipo : 'departamento';
    if (!grupoValor) return jsonError('Informe o valor do grupo para envio em massa.');

    const { data: groupData, error: groupError } = await supabase
      .from('colaboradores')
      .select('id')
      .eq(tipo, grupoValor)
      .is('data_desligamento', null);

    if (groupError) return jsonError(groupError.message, 400);
    destinatarios = (groupData || []).map((item) => item.id);
  } else if (colaboradorId) {
    destinatarios = [colaboradorId];
  } else {
    return jsonError('Selecione o colaborador ou defina um destino em massa.');
  }

  if (!destinatarios.length) return jsonError('Nenhum colaborador encontrado para este destino.');

  const payloads = destinatarios.map((id) => ({
    colaborador_id: id,
    titulo_documento: titulo,
    tipo_documento: ['Documento', 'Atestado', 'Comprovante', 'Outros'].includes(tipoDocumento)
      ? tipoDocumento
      : 'Documento',
    arquivo_url: arquivoUrl || null,
    status: 'Enviado',
    enviado_por: 'RH',
    observacao: String(body?.observacao || '').trim() || null,
    requer_assinatura: Boolean(requerAssinatura),
    status_leitura: requerAssinatura ? 'Pendente' : 'Lido',
  }));

  const { data, error } = await supabase
    .from('documentos_colaborador')
    .insert(payloads)
    .select('*, colaboradores(nome_completo, email_corporativo)');

  if (error) return jsonError(error.message, 400);

  for (const item of data || []) {
    await logAuditoria({
      colaboradorId: item.colaborador_id,
      usuarioRhId: session.id,
      acao: arquivoUrl ? 'DOCUMENTO_ENVIADO_RH' : 'DOCUMENTO_SOLICITADO_RH',
      detalhes: { titulo, documento_id: item.id, destino },
      ip,
      userAgent,
    });
  }

  return NextResponse.json({
    item: (data || [])[0] || null,
    items: data || [],
    count: (data || []).length,
  }, { status: 201 });
}
