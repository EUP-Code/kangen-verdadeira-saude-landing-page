import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { canManageUsers } from '@/lib/rbac';
import { NIVEIS_ACESSO } from '@/lib/constants';

/** Atualiza status ou nível de uma conta do RH. */
export async function PUT(request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);
  if (!canManageUsers(session.nivel_acesso)) return jsonError('Acesso restrito ao MASTER.', 403);
  if (params.id === session.id) return jsonError('Não é possível alterar a própria conta por esta tela.');

  const body = await request.json().catch(() => null);
  const updates = {};
  if (typeof body?.status === 'boolean') updates.status = body.status;
  if (body?.nivel_acesso) {
    if (!NIVEIS_ACESSO.includes(body.nivel_acesso)) return jsonError('Nível inválido.');
    updates.nivel_acesso = body.nivel_acesso;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('usuarios_rh')
    .update(updates)
    .eq('id', params.id)
    .select('id, nome, email, nivel_acesso, status, criado_em')
    .single();

  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ item: data });
}
