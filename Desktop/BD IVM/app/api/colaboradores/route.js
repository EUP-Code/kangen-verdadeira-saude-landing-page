import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { normalizeColaboradorPayload } from '@/lib/colaboradores';
import { canCreateColaborador } from '@/lib/rbac';
import { PAGE_SIZE } from '@/lib/constants';

/**
 * Lista colaboradores com busca, filtro e paginação.
 */
export async function GET(request) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || '').trim();
  const vinculo = searchParams.get('tipo_vinculo') || '';
  const unidade = searchParams.get('unidade') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('colaboradores')
    .select(
      'id, nome_completo, cpf, cargo, departamento, unidade_de_trabalho, tipo_vinculo, foto_colaborador_url, data_desligamento, telefone, email_corporativo, data_admissao',
      { count: 'exact' },
    )
    .order('nome_completo', { ascending: true })
    .range(from, to);

  if (q) {
    query = query.or(
      `nome_completo.ilike.%${q}%,cpf.ilike.%${q}%,unidade_de_trabalho.ilike.%${q}%`,
    );
  }
  if (vinculo) query = query.eq('tipo_vinculo', vinculo);
  if (unidade) query = query.ilike('unidade_de_trabalho', `%${unidade}%`);

  const { data, error, count } = await query;
  if (error) return jsonError(error.message, 500);

  return NextResponse.json({
    items: data || [],
    total: count || 0,
    page,
    pageSize: PAGE_SIZE,
  });
}

/**
 * Cria um colaborador.
 */
export async function POST(request) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);
  if (!canCreateColaborador(session.nivel_acesso)) {
    return jsonError('Sem permissão para incluir colaboradores.', 403);
  }

  const body = await request.json().catch(() => null);
  if (!body?.nome_completo) return jsonError('Nome completo é obrigatório.');

  const payload = normalizeColaboradorPayload(body);
  payload.usuario_rh_responsavel = session.id;
  payload.nivel_acesso_rh = session.nivel_acesso;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .insert(payload)
    .select()
    .single();

  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ item: data }, { status: 201 });
}
