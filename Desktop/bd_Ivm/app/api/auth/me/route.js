import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/** Retorna o usuário autenticado com os dados do perfil, incluindo a assinatura do onboarding. */
export async function GET() {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const user = { ...session };

  if (session.tipo === 'COLABORADOR') {
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('colaboradores')
        .select('id, nome_completo, email_corporativo, cargo, departamento, unidade_de_trabalho, foto_colaborador_url, assinatura_digital_url, tipo_assinatura, nome_assinatura, data_aceite_termos')
        .eq('id', session.id)
        .maybeSingle();

      if (!error && data) {
        user.id = data.id;
        user.nome = data.nome_completo || session.nome;
        user.nome_completo = data.nome_completo || session.nome;
        user.email = data.email_corporativo || session.email;
        user.cargo = data.cargo || null;
        user.departamento = data.departamento || null;
        user.unidade_de_trabalho = data.unidade_de_trabalho || null;
        user.foto_colaborador_url = data.foto_colaborador_url || null;
        user.assinatura_digital_url = data.assinatura_digital_url || null;
        user.tipo_assinatura = data.tipo_assinatura || null;
        user.nome_assinatura = data.nome_assinatura || null;
        user.data_aceite_termos = data.data_aceite_termos || null;
      }
    } catch {
      // Mantém a sessão do JWT mesmo se a consulta ao perfil falhar.
    }
  }

  return NextResponse.json({ user });
}
