import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/** Cards do dashboard: totais, ativos, voluntários e unidades. */
export async function GET() {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .select('id, tipo_vinculo, data_desligamento, unidade_de_trabalho');

  if (error) return jsonError(error.message, 500);

  const rows = data || [];
  const unidades = new Set(
    rows.map((row) => row.unidade_de_trabalho).filter(Boolean),
  );

  return NextResponse.json({
    total: rows.length,
    ativos: rows.filter((row) => !row.data_desligamento).length,
    voluntarios: rows.filter((row) => row.tipo_vinculo === 'Voluntário').length,
    unidades: unidades.size,
  });
}
