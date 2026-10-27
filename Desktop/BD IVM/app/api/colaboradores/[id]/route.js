import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { normalizeColaboradorPayload } from '@/lib/colaboradores';
import { canDeleteColaborador, sanitizePayloadByRole } from '@/lib/rbac';

/**
 * Detalhe completo do colaborador (ficha).
 */
export async function GET(_request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .select('*')
    .eq('id', params.id)
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  if (!data) return jsonError('Colaborador não encontrado.', 404);
  return NextResponse.json({ item: data });
}

/**
 * Atualiza colaborador respeitando restrições de perfil.
 */
export async function PUT(request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const body = await request.json().catch(() => null);
  if (!body) return jsonError('Payload inválido.');

  const payload = sanitizePayloadByRole(
    session.nivel_acesso,
    normalizeColaboradorPayload(body),
  );

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .update(payload)
    .eq('id', params.id)
    .select()
    .single();

  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ item: data });
}

/**
 * Exclusão permanente — somente MASTER.
 */
export async function DELETE(_request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);
  if (!canDeleteColaborador(session.nivel_acesso)) {
    return jsonError('Exclusão permanente permitida apenas ao perfil MASTER.', 403);
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('colaboradores').delete().eq('id', params.id);
  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ ok: true });
}
