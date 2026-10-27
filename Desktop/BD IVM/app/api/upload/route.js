import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { BUCKET_ATESTADOS, BUCKET_FOTOS } from '@/lib/constants';

const BUCKETS = {
  foto: BUCKET_FOTOS,
  atestado: BUCKET_ATESTADOS,
};

/**
 * Envia mídia ao Supabase Storage e devolve a URL pública.
 */
export async function POST(request) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const form = await request.formData();
  const file = form.get('file');
  const kind = String(form.get('kind') || 'foto');
  const bucket = BUCKETS[kind];

  if (!file || typeof file === 'string') return jsonError('Arquivo é obrigatório.');
  if (!bucket) return jsonError('Tipo de upload inválido.');

  const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  const path = `${session.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(bucket).upload(path, buffer, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) return jsonError(error.message, 400);

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl, path, bucket });
}
