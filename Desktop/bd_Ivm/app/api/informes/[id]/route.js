import { jsonError, getSession } from '@/lib/auth';
import { requireColaborador, requireRh } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { NextResponse } from 'next/server';

export async function PUT(request, { params }) {
  const session = await getSession();
  const denied = requireColaborador(session);
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const status = String(body?.status || 'Lido').trim();
  if (!['Lido', 'Pendente'].includes(status)) {
    return jsonError('Status inválido.', 400);
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaborador_informe_status')
    .upsert({
      informe_id: params.id,
      colaborador_id: session.id,
      status,
      lido_em: status === 'Lido' ? new Date().toISOString() : null,
    }, { onConflict: 'informe_id,colaborador_id' })
    .select()
    .single();

  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ item: data });
}

/**
 * Remove um informe — exclusivo do RH.
 */
export async function DELETE(_request, { params }) {
  const session = await getSession();
  const denied = requireRh(session);
  if (denied) return denied;

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('informes_rh').delete().eq('id', params.id);
  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ ok: true });
}
