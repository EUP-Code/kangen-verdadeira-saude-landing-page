import { NextResponse } from 'next/server';
import { getSession, hashPassword, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { normalizeColaboradorPayload, toPublicColaborador } from '@/lib/colaboradores';
import { canDeleteColaborador, sanitizePayloadByRole } from '@/lib/rbac';
import { isColaboradorSession, requireRh } from '@/lib/session';

/**
 * Detalhe completo do colaborador (ficha).
 */
export async function GET(_request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  if (isColaboradorSession(session) && session.id !== params.id) {
    return jsonError('Acesso restrito à própria ficha.', 403);
  }
  if (!isColaboradorSession(session)) {
    const denied = requireRh(session);
    if (denied) return denied;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .select('*')
    .eq('id', params.id)
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  if (!data) return jsonError('Colaborador não encontrado.', 404);
  return NextResponse.json({ item: toPublicColaborador(data) });
}

/**
 * Atualiza colaborador respeitando restrições de perfil.
 */
export async function PUT(request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const body = await request.json().catch(() => null);
  if (!body) return jsonError('Payload inválido.');

  const supabase = getSupabaseAdmin();

  if (isColaboradorSession(session) && session.id === params.id) {
    const payload = {};
    if (body.assinatura_digital_url !== undefined) {
      payload.assinatura_digital_url = String(body.assinatura_digital_url || '').trim() || null;
    }
    if (body.tipo_assinatura !== undefined) {
      const tipo = String(body.tipo_assinatura).trim().toLowerCase();
      payload.tipo_assinatura = ['desenho', 'digitada', 'arquivo'].includes(tipo) ? tipo : 'desenho';
    }
    if (body.nome_assinatura !== undefined) {
      payload.nome_assinatura = String(body.nome_assinatura || '').trim() || null;
    }

    if (Object.keys(payload).length === 0) {
      return jsonError('Nenhum campo permitido para atualização do colaborador.', 400);
    }

    const { data, error } = await supabase
      .from('colaboradores')
      .update(payload)
      .eq('id', params.id)
      .select()
      .single();

    if (error) return jsonError(error.message, 400);
    return NextResponse.json({ item: toPublicColaborador(data) });
  }

  const denied = requireRh(session);
  if (denied) return denied;

  const payload = sanitizePayloadByRole(
    session.nivel_acesso,
    normalizeColaboradorPayload(body),
  );

  const senhaPortal = String(body.senha_portal || '').trim();
  if (senhaPortal) {
    payload.senha_hash = await hashPassword(senhaPortal);
  }

  const { data, error } = await supabase
    .from('colaboradores')
    .update(payload)
    .eq('id', params.id)
    .select()
    .single();

  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ item: toPublicColaborador(data) });
}

/**
 * Exclusão permanente — somente MASTER.
 */
export async function DELETE(_request, { params }) {
  const session = await getSession();
  const denied = requireRh(session);
  if (denied) return denied;
  if (!canDeleteColaborador(session.nivel_acesso)) {
    return jsonError('Exclusão permanente permitida apenas ao perfil MASTER.', 403);
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('colaboradores').delete().eq('id', params.id);
  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ ok: true });
}
