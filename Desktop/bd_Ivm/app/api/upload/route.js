import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import {
  BUCKET_ASSINATURAS,
  BUCKET_ATESTADOS,
  BUCKET_DOCUMENTOS,
  BUCKET_FOTOS,
} from '@/lib/constants';
import { isColaboradorSession, isRhSession } from '@/lib/session';

const BUCKETS = {
  foto: BUCKET_FOTOS,
  atestado: BUCKET_ATESTADOS,
  assinatura: BUCKET_ASSINATURAS,
  documento: BUCKET_DOCUMENTOS,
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

  if (isColaboradorSession(session) && !['assinatura', 'documento'].includes(kind)) {
    return jsonError('Colaborador só pode enviar assinatura ou documentos.', 403);
  }
  if (!isRhSession(session) && !isColaboradorSession(session)) {
    return jsonError('Sem permissão de upload.', 403);
  }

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
