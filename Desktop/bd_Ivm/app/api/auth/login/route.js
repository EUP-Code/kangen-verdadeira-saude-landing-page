import { NextResponse } from 'next/server';
import { attachAuthCookie, jsonError, signToken, verifyPassword } from '@/lib/auth';
import { getPendenciasColaborador, isOnboardingCompleto } from '@/lib/onboarding';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/**
 * Autentica RH ou colaborador e grava o JWT em cookie httpOnly.
 * @param {Request} request
 */
export async function POST(request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  const senha = String(body?.senha || '');
  const perfil = String(body?.perfil || 'RH').toUpperCase();

  if (!email || !senha) {
    return jsonError('Informe e-mail e senha.');
  }

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch {
    return jsonError('Supabase não configurado. Preencha o arquivo .env.local.', 500);
  }

  if (perfil === 'COLABORADOR') {
    return loginColaborador(supabase, email, senha);
  }

  return loginRh(supabase, email, senha);
}

async function loginRh(supabase, email, senha) {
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

  const sessionUser = {
    id: user.id,
    nome: user.nome,
    email: user.email,
    nivel_acesso: user.nivel_acesso,
    tipo: 'RH',
  };
  const token = await signToken(sessionUser);
  const response = NextResponse.json({ user: sessionUser, redirectTo: '/dashboard' });
  return attachAuthCookie(response, token);
}

async function loginColaborador(supabase, email, senha) {
  const selectCols = 'id, nome_completo, email_corporativo, email_pessoal, senha_hash, data_desligamento, aceite_sala_segura, aceite_codigo_conduta, aceite_saude_bem_estar, assinatura_digital_url, data_aceite_termos';

  const { data: byCorp, error: corpError } = await supabase
    .from('colaboradores')
    .select(selectCols)
    .ilike('email_corporativo', email)
    .maybeSingle();

  if (corpError) return jsonError('Falha ao consultar colaborador. Verifique o projeto Supabase.', 500);

  let user = byCorp;
  if (!user) {
    const { data: byPessoal, error: pessoalError } = await supabase
      .from('colaboradores')
      .select(selectCols)
      .ilike('email_pessoal', email)
      .maybeSingle();
    if (pessoalError) return jsonError('Falha ao consultar colaborador. Verifique o projeto Supabase.', 500);
    user = byPessoal;
  }

  if (!user) return jsonError('Credenciais inválidas.', 401);
  if (user.data_desligamento) return jsonError('Acesso encerrado para este colaborador.', 403);
  if (!user.senha_hash) {
    return jsonError('Portal ainda não habilitado. Solicite a senha de acesso ao RH.', 403);
  }

  const ok = await verifyPassword(senha, user.senha_hash);
  if (!ok) return jsonError('Credenciais inválidas.', 401);

  const pendencias = await getPendenciasColaborador(supabase, user.id);
  const onboardingCompleto = isOnboardingCompleto(user, pendencias);
  const sessionUser = {
    id: user.id,
    nome: user.nome_completo,
    email: user.email_corporativo || user.email_pessoal || email,
    nivel_acesso: 'COLABORADOR',
    tipo: 'COLABORADOR',
    onboarding_completo: onboardingCompleto,
  };
  const token = await signToken(sessionUser);
  const response = NextResponse.json({
    user: sessionUser,
    redirectTo: onboardingCompleto ? '/portal' : '/onboarding',
  });
  return attachAuthCookie(response, token);
}
