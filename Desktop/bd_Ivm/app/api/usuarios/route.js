import { NextResponse } from 'next/server';
import { getSession, hashPassword, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { canManageUsers } from '@/lib/rbac';
import { NIVEIS_ACESSO } from '@/lib/constants';

/** Lista contas do RH. */
export async function GET() {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);
  if (!canManageUsers(session.nivel_acesso)) return jsonError('Acesso restrito ao MASTER.', 403);

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('usuarios_rh')
    .select('id, nome, email, nivel_acesso, status, criado_em')
    .order('criado_em', { ascending: false });

  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ items: data || [] });
}

/** Cria conta do RH. */
export async function POST(request) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);
  if (!canManageUsers(session.nivel_acesso)) return jsonError('Acesso restrito ao MASTER.', 403);

  const body = await request.json().catch(() => null);
  const nome = String(body?.nome || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const senha = String(body?.senha || '');
  const nivel_acesso = String(body?.nivel_acesso || 'OPERADOR');

  if (!nome || !email || !senha) return jsonError('Nome, e-mail e senha são obrigatórios.');
  if (!NIVEIS_ACESSO.includes(nivel_acesso)) return jsonError('Nível de acesso inválido.');

  const senha_hash = await hashPassword(senha);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('usuarios_rh')
    .insert({ nome, email, senha_hash, nivel_acesso, status: true })
    .select('id, nome, email, nivel_acesso, status, criado_em')
    .single();

  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ item: data }, { status: 201 });
}
