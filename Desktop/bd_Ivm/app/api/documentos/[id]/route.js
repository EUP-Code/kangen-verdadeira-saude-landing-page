import { NextResponse } from 'next/server';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getSession, jsonError } from '@/lib/auth';
import { logAuditoria, getRequestMeta } from '@/lib/audit';
import { BUCKET_DOCUMENTOS, STATUS_DOCUMENTO } from '@/lib/constants';
import { isColaboradorSession, requireRh } from '@/lib/session';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function detectImageFormat(buffer) {
  if (!buffer || buffer.length < 8) return null;

  const signature = buffer.subarray(0, 8);
  const hex = signature.toString('hex').toLowerCase();

  if (hex.startsWith('89504e470d0a1a0a')) return 'png';
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';

  const text = buffer.toString('ascii', 0, 64).toLowerCase();
  if (text.includes('png')) return 'png';
  if (text.includes('jpeg') || text.includes('jpg')) return 'jpg';
  return null;
}

async function buildSignedDocumentBuffer({ originalUrl, signatureUrl, nomeAssinatura }) {
  const response = await fetch(originalUrl);
  if (!response.ok) throw new Error('Não foi possível obter o documento original para assinar.');

  const originalBuffer = Buffer.from(await response.arrayBuffer());
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  const originalUrlNormalized = String(originalUrl || '').toLowerCase();
  const isPdf = originalUrlNormalized.endsWith('.pdf') || contentType.includes('pdf');
  const isImage = contentType.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(originalUrlNormalized);

  const pdfDoc = isPdf ? await PDFDocument.load(originalBuffer) : await PDFDocument.create();
  const pages = isPdf ? pdfDoc.getPages() : [pdfDoc.addPage([595, 842])];
  const page = pages[pages.length - 1];
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  if (!isPdf && isImage) {
    const format = detectImageFormat(originalBuffer) || (originalUrlNormalized.endsWith('.png') || contentType.includes('png') ? 'png' : 'jpg');
    const imageSource = format === 'png' ? await pdfDoc.embedPng(originalBuffer) : await pdfDoc.embedJpg(originalBuffer);

    const pageWidth = page.getWidth();
    const pageHeight = page.getHeight();
    const scale = Math.min((pageWidth - 30) / imageSource.width, (pageHeight - 120) / imageSource.height);
    const drawWidth = imageSource.width * scale;
    const drawHeight = imageSource.height * scale;

    page.drawImage(imageSource, {
      x: (pageWidth - drawWidth) / 2,
      y: (pageHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }

  const signatureName = String(nomeAssinatura || 'Colaborador').trim() || 'Colaborador';
  const footerText = `Assinado eletronicamente por ${signatureName}`;
  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();

  page.drawText(footerText, {
    x: 42,
    y: 18,
    size: 10,
    font,
    color: rgb(0.2, 0.2, 0.2),
  });

  const signatureResponse = await fetch(signatureUrl);
  if (signatureResponse.ok) {
    try {
      const signatureBuffer = Buffer.from(await signatureResponse.arrayBuffer());
      const signatureFormat = detectImageFormat(signatureBuffer)
        || (String(signatureUrl || '').toLowerCase().includes('.png') || signatureResponse.headers.get('content-type')?.includes('png') ? 'png' : 'jpg');

      const image = signatureFormat === 'png' ? await pdfDoc.embedPng(signatureBuffer) : await pdfDoc.embedJpg(signatureBuffer);

      const signatureWidth = Math.min(180, Math.max(110, pageWidth * 0.28));
      const signatureHeight = signatureWidth * 0.38;
      const x = pageWidth / 2 - signatureWidth / 2;
      const y = 38;

      page.drawImage(image, {
        x,
        y,
        width: signatureWidth,
        height: signatureHeight,
      });
    } catch (error) {
      console.error('Falha ao incorporar assinatura no PDF:', error);
      throw new Error('A assinatura eletrônica não pôde ser incorporada ao PDF final.');
    }
  }

  return Buffer.from(await pdfDoc.save());
}

/**
 * Colaborador anexa arquivo; RH atualiza status de análise.
 * @param {Request} request
 */
export async function PUT(request, { params }) {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);

  const body = await request.json().catch(() => null);
  if (!body) return jsonError('Payload inválido.');

  const supabase = getSupabaseAdmin();
  const fieldSupport = await (async () => {
    try {
      const { error } = await supabase
        .from('documentos_colaborador')
        .select('requer_assinatura, status_leitura, assinado_em')
        .limit(1);

      if (error) {
        const message = String(error.message || '').toLowerCase();
        return {
          requer_assinatura: !message.includes('requer_assinatura'),
          status_leitura: !message.includes('status_leitura'),
          assinado_em: !message.includes('assinado_em'),
        };
      }

      return {
        requer_assinatura: true,
        status_leitura: true,
        assinado_em: true,
      };
    } catch {
      return { requer_assinatura: true, status_leitura: true, assinado_em: true };
    }
  })();

  const { data: current, error: lookupError } = await supabase
    .from('documentos_colaborador')
    .select('*')
    .eq('id', params.id)
    .maybeSingle();

  if (lookupError) return jsonError(lookupError.message, 500);
  if (!current) return jsonError('Documento não encontrado.', 404);

  const { ip, userAgent } = getRequestMeta(request);

  if (isColaboradorSession(session)) {
    if (current.colaborador_id !== session.id) {
      return jsonError('Documento de outro colaborador.', 403);
    }

    const arquivoUrl = body.arquivo_url ? String(body.arquivo_url).trim() : current.arquivo_url;
    const statusLeitura = body.status_leitura ? String(body.status_leitura).trim() : current.status_leitura || 'Pendente';
    const observacao = 'observacao' in body ? String(body.observacao || '').trim() || null : current.observacao;
    const payload = {
      arquivo_url: arquivoUrl || null,
      enviado_por: 'Colaborador',
      status: 'Enviado',
      observacao,
    };

    if (body.assinar_documento === true && arquivoUrl) {
      const { data: colaborador, error: colaboradorError } = await supabase
        .from('colaboradores')
        .select('nome_completo, assinatura_digital_url')
        .eq('id', session.id)
        .maybeSingle();

      if (colaboradorError) return jsonError(colaboradorError.message, 400);

      const assinaturaUrl = String(body.assinatura_digital_url || colaborador?.assinatura_digital_url || '').trim();

      if (assinaturaUrl) {
        try {
          const output = await buildSignedDocumentBuffer({
            originalUrl: arquivoUrl,
            signatureUrl: assinaturaUrl,
            nomeAssinatura: body.nome_assinatura || colaborador?.nome_completo || session.nome,
          });

          const signedPath = `${session.id}/${Date.now()}-documento-assinado-${crypto.randomUUID()}.pdf`;
          const { error: uploadError } = await supabase.storage.from(BUCKET_DOCUMENTOS).upload(signedPath, output, {
            contentType: 'application/pdf',
            upsert: false,
          });

          if (uploadError) return jsonError(uploadError.message, 400);

          const { data: signedUrlData } = supabase.storage.from(BUCKET_DOCUMENTOS).getPublicUrl(signedPath);
          payload.arquivo_url = signedUrlData.publicUrl;
        } catch (error) {
          return jsonError(error.message || 'Não foi possível gerar o PDF assinado.', 400);
        }
      }
    }

    if (fieldSupport.status_leitura) {
      payload.status_leitura = ['Lido', 'Pendente'].includes(statusLeitura) ? statusLeitura : 'Pendente';
    }

    if (fieldSupport.assinado_em && (body.assinado_em || body.assinar === true || body.status_leitura === 'Lido')) {
      payload.assinado_em = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('documentos_colaborador')
      .update(payload)
      .eq('id', params.id)
      .select('*, colaboradores(nome_completo, email_corporativo)')
      .single();

    if (error) return jsonError(error.message, 400);
    await logAuditoria({
      colaboradorId: session.id,
      acao: 'DOCUMENTO_UPLOAD_COLABORADOR',
      detalhes: { documento_id: params.id },
      ip,
      userAgent,
    });
    return NextResponse.json({ item: data });
  }

  const denied = requireRh(session);
  if (denied) return denied;

  const payload = {};
  if (body.status && STATUS_DOCUMENTO.includes(body.status)) payload.status = body.status;
  if ('observacao' in body) payload.observacao = String(body.observacao || '').trim() || null;
  if (body.arquivo_url) payload.arquivo_url = String(body.arquivo_url).trim();
  if (fieldSupport.requer_assinatura && body.requer_assinatura !== undefined) {
    payload.requer_assinatura = Boolean(body.requer_assinatura);
  }
  if (fieldSupport.status_leitura && body.status_leitura) {
    payload.status_leitura = String(body.status_leitura).trim();
  }
  if (body.titulo_documento) payload.titulo_documento = String(body.titulo_documento).trim();
  if (body.tipo_documento) {
    const tipo = String(body.tipo_documento).trim();
    payload.tipo_documento = ['Documento', 'Atestado', 'Comprovante', 'Outros'].includes(tipo) ? tipo : 'Documento';
  }

  const { data, error } = await supabase
    .from('documentos_colaborador')
    .update(payload)
    .eq('id', params.id)
    .select('*, colaboradores(nome_completo, email_corporativo)')
    .single();

  if (error) return jsonError(error.message, 400);

  await logAuditoria({
    colaboradorId: current.colaborador_id,
    usuarioRhId: session.id,
    acao: 'DOCUMENTO_ATUALIZADO_RH',
    detalhes: { documento_id: params.id, ...payload },
    ip,
    userAgent,
  });

  return NextResponse.json({ item: data });
}
