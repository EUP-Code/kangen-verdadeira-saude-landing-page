import { NextResponse } from 'next/server';
import { attachAuthCookie, jsonError, signToken, verifyPassword } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/**
 * Autentica um usuário do RH e grava o JWT em cookie httpOnly.
 * @param {Request} request
 */
export async function POST(request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  const senha = String(body?.senha || '');

  if (!email || !senha) {
    return jsonError('Informe e-mail e senha.');
  }

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (error) {
    return jsonError('Supabase não configurado. Preencha o arquivo .env.local.', 500);
  }

  const { data: user, error } = await supabase
    .from('usuarios_rh')
    .select('id, nome, email, senha_hash, nivel_acesso, status')
    .eq('email', email)
    .maybeSingle();

  if (error) return jsonError('Falha ao consultar usuário. Verifique o projeto Supabase.', 500);
  if (!user) return jsonError('Credenciais inválidas.', 401);
  if (!user.status) return jsonError('Usuário inativo.', 403);

  const ok = await verifyPassword(senha, user.senha_hash);
  if (!ok) return jsonError('Credenciais inválidas.', 401);

  const token = await signToken(user);
  const response = NextResponse.json({
    user: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      nivel_acesso: user.nivel_acesso,
    },
  });
  return attachAuthCookie(response, token);
}
