import { getSession, jsonError } from '@/lib/auth';
import { buildColaboradorPdf } from '@/lib/ficha-pdf';
import { requireRh } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

/**
 * Exporta a ficha completa do colaborador em PDF.
 */
export async function GET(_request, { params }) {
  const session = await getSession();
  const denied = requireRh(session);
  if (denied) return denied;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('colaboradores')
    .select('*')
    .eq('id', params.id)
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  if (!data) return jsonError('Colaborador não encontrado.', 404);

  const pdf = await buildColaboradorPdf(data);
  const slug = String(data.nome_completo || 'colaborador')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="ficha-${slug || params.id}.pdf"`,
    },
  });
}
