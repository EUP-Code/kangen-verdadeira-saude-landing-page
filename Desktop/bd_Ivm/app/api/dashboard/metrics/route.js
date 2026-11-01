import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getPendenciasColaborador, isOnboardingCompleto } from '@/lib/onboarding';
import { requireRh } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/** Cards do dashboard: totais, ativos, voluntários e unidades. */
export async function GET() {
  const session = await getSession();
  const denied = requireRh(session);
  if (denied) return denied;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .select('id, tipo_vinculo, data_desligamento, unidade_de_trabalho, aceite_sala_segura, aceite_codigo_conduta, aceite_saude_bem_estar, assinatura_digital_url, data_aceite_termos');

  if (error) return jsonError(error.message, 500);

  const rows = data || [];
  const unidades = new Set(
    rows.map((row) => row.unidade_de_trabalho).filter(Boolean),
  );

  const pendenciasPorColaborador = await Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      pendencias: await getPendenciasColaborador(supabase, row.id),
    })),
  );

  return NextResponse.json({
    total: rows.length,
    ativos: rows.filter((row) => !row.data_desligamento).length,
    voluntarios: rows.filter((row) => row.tipo_vinculo === 'Voluntário').length,
    unidades: unidades.size,
    onboarding_pendente: rows.filter((row) => {
      const pendencias = pendenciasPorColaborador.find((item) => item.id === row.id)?.pendencias || {};
      return !isOnboardingCompleto(row, pendencias);
    }).length,
  });
}
