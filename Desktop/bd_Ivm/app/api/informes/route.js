import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { PRIORIDADES_INFORME } from '@/lib/constants';
import { requireRh } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/**
 * Feed de informes do RH (colaborador e RH).
 */
export async function GET() {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('informes_rh')
    .select('id, titulo, conteudo, prioridade, criado_por, criado_em, usuarios_rh(nome)')
    .order('criado_em', { ascending: false })
    .limit(80);

  let statusMap = {};
  if (session.tipo === 'COLABORADOR' || session.nivel_acesso === 'COLABORADOR') {
    try {
      const { data: leituraData } = await supabase
        .from('colaborador_informe_status')
        .select('informe_id, status')
        .eq('colaborador_id', session.id);

      statusMap = Object.fromEntries((leituraData || []).map((item) => [item.informe_id, item.status]));

      const ids = Object.keys(statusMap);
      if (!ids.length) return NextResponse.json({ items: [] });

      query = query.in('id', ids);
    } catch {
      return NextResponse.json({ items: [] });
    }
  }

  const { data, error } = await query;
  if (error) return jsonError(error.message, 500);

  const items = (data || []).map((item) => ({
    ...item,
    autor_nome: item.usuarios_rh?.nome || 'RH',
    status_leitura: statusMap[item.id] || 'Pendente',
    usuarios_rh: undefined,
  }));

  return NextResponse.json({ items });
}

/**
 * Publica um comunicado — exclusivo do RH.
 * @param {Request} request
 */
export async function POST(request) {
  const session = await getSession();
  const denied = requireRh(session);
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const titulo = String(body?.titulo || '').trim();
  const conteudo = String(body?.conteudo || '').trim();
  const prioridadeRaw = String(body?.prioridade || '').trim();
  const prioridade = ['Informativo', 'Importante', 'Obrigatório', 'Obrigatorio'].includes(prioridadeRaw)
    ? prioridadeRaw
    : 'Informativo';
  const destinatarioId = String(body?.colaborador_id || body?.destinatario_id || '').trim();

  if (!titulo || !conteudo) return jsonError('Título e conteúdo são obrigatórios.');

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('informes_rh')
    .insert({
      titulo,
      conteudo,
      prioridade,
      criado_por: session.id,
    })
    .select()
    .single();

  if (error) return jsonError(error.message, 400);

  if (destinatarioId) {
    const { error: statusError } = await supabase
      .from('colaborador_informe_status')
      .insert({
        informe_id: data.id,
        colaborador_id: destinatarioId,
        status: 'Pendente',
      });

    if (statusError) return jsonError(statusError.message, 400);
  } else {
    const { data: colaboradores, error: colaboradoresError } = await supabase
      .from('colaboradores')
      .select('id')
      .is('data_desligamento', null);

    if (colaboradoresError) return jsonError(colaboradoresError.message, 400);

    const rows = (colaboradores || []).map((colaborador) => ({
      informe_id: data.id,
      colaborador_id: colaborador.id,
      status: 'Pendente',
    }));

    if (rows.length) {
      const { error: statusError } = await supabase
        .from('colaborador_informe_status')
        .insert(rows);

      if (statusError) return jsonError(statusError.message, 400);
    }
  }

  return NextResponse.json({ item: data }, { status: 201 });
}
