import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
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

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

async function resolveSignatureAnchorFromDocument({ originalBuffer, pageWidth, pageHeight, signatureWidth, signatureHeight }) {
  try {
    const pdfJs = await pdfjsLib.getDocument({ data: originalBuffer }).promise;
    const page = await pdfJs.getPage(1);
    const textContent = await page.getTextContent();

    const items = (textContent.items || [])
      .map((item) => ({
        text: String(item.str || '').trim(),
        x: Number(item.transform?.[4] ?? 0),
        y: Number(item.transform?.[5] ?? 0),
        width: Number(item.width ?? 0),
      }))
      .filter((item) => item.text && item.x >= 0 && item.y >= 0);

    const defaultAnchor = {
      x: clampNumber(42, 12, Math.max(12, pageWidth - signatureWidth - 12)),
      y: clampNumber(42, 12, Math.max(12, pageHeight - signatureHeight - 12)),
    };

    if (items.length === 0) return defaultAnchor;

    const bottomItems = items.filter((item) => item.y <= pageHeight * 0.82 && item.y >= 24);
    if (bottomItems.length === 0) return defaultAnchor;

    const groups = new Map();
    for (const item of bottomItems) {
      const key = Math.round(item.y / 6);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }

    const fieldGroups = [...groups.values()]
      .map((group) => {
        const ordered = [...group].sort((a, b) => a.x - b.x);
        const minX = ordered[0]?.x ?? 0;
        const maxX = ordered[ordered.length - 1]?.x + (ordered[ordered.length - 1]?.width ?? 0);
        const avgY = ordered.reduce((sum, item) => sum + item.y, 0) / ordered.length;
        const hasLabelKeyword = ordered.some((item) => /(nome|contratante|contratado|assinatura|rubrica|cargo|data|funcionario|representante|colaborador)/i.test(item.text));
        const hasLineLikeDensity = ordered.length >= 2;
        const leftBound = Math.min(...ordered.map((item) => item.x));
        const rightBound = Math.max(...ordered.map((item) => item.x + (item.width || 0)));

        return {
          y: avgY,
          x: leftBound + (rightBound - leftBound) / 2,
          width: Math.max(30, rightBound - leftBound),
          leftBound,
          rightBound,
          items: ordered,
          rank: hasLabelKeyword || hasLineLikeDensity ? 1 : 0,
        };
      })
      .filter((group) => group.rank === 1)
      .sort((a, b) => b.y - a.y);

    if (fieldGroups.length > 0) {
      const selected = fieldGroups[0];
      const signatureCenterX = clampNumber(selected.leftBound + (selected.rightBound - selected.leftBound) * 0.45, 12, Math.max(12, pageWidth - signatureWidth - 12));
      const signatureY = clampNumber(selected.y - 24, 12, Math.max(12, pageHeight - signatureHeight - 12));

      return {
        x: signatureCenterX - signatureWidth / 2,
        y: signatureY,
      };
    }

    const sorted = [...bottomItems].sort((a, b) => b.y - a.y);
    const candidate = sorted[0];
    const x = clampNumber(candidate.x, 12, Math.max(12, pageWidth - signatureWidth - 12));
    const y = clampNumber(candidate.y - 18, 12, Math.max(12, pageHeight - signatureHeight - 12));
    return { x, y };
  } catch {
    return {
      x: clampNumber(42, 12, Math.max(12, pageWidth - signatureWidth - 12)),
      y: clampNumber(42, 12, Math.max(12, pageHeight - signatureHeight - 12)),
    };
  }
}

function normalizeSignaturePosition({ signaturePosition, pageWidth, pageHeight, defaultWidth, defaultHeight }) {
  const width = Number(signaturePosition?.width ?? defaultWidth ?? 150);
  const height = Number(signaturePosition?.height ?? defaultHeight ?? 50);
  const safeWidth = clampNumber(width, 30, Math.max(30, pageWidth - 20));
  const safeHeight = clampNumber(height, 20, Math.max(20, pageHeight - 20));

  if (signaturePosition && Number.isFinite(Number(signaturePosition.x)) && Number.isFinite(Number(signaturePosition.y))) {
    const x = Number(signaturePosition.x);
    const y = Number(signaturePosition.y);

    if (x > 1 || y > 1) {
      return {
        x: clampNumber(x, 0, Math.max(0, pageWidth - safeWidth)),
        y: clampNumber(y, 0, Math.max(0, pageHeight - safeHeight)),
        width: safeWidth,
        height: safeHeight,
      };
    }
  }

  const normalizedX = clampNumber(Number(signaturePosition?.x ?? 0.72), 0, 1);
  const normalizedY = clampNumber(Number(signaturePosition?.y ?? 0.82), 0, 1);

  return {
    x: clampNumber(normalizedX * pageWidth, 0, Math.max(0, pageWidth - safeWidth)),
    y: clampNumber((normalizedY * pageHeight) - safeHeight, 0, Math.max(0, pageHeight - safeHeight)),
    width: safeWidth,
    height: safeHeight,
  };
}

function buildPdfImagePlacement({ signaturePosition, pageWidth, pageHeight, containerWidth, containerHeight }) {
  if (!signaturePosition) {
    return { x: 0, y: 0, width: 150, height: 50 };
  }

  const hasDomCoordinates = Number.isFinite(Number(signaturePosition.left)) && Number.isFinite(Number(signaturePosition.top));
  if (!hasDomCoordinates) {
    return {
      x: clampNumber(Number(signaturePosition.x ?? 0), 0, Math.max(0, pageWidth)),
      y: clampNumber(Number(signaturePosition.y ?? 0), 0, Math.max(0, pageHeight)),
      width: clampNumber(Number(signaturePosition.width ?? 150), 0, Math.max(0, pageWidth)),
      height: clampNumber(Number(signaturePosition.height ?? 50), 0, Math.max(0, pageHeight)),
    };
  }

  const safeContainerWidth = Number(containerWidth) > 0 ? Number(containerWidth) : pageWidth;
  const safeContainerHeight = Number(containerHeight) > 0 ? Number(containerHeight) : pageHeight;
  const scaleX = pageWidth / safeContainerWidth;
  const scaleY = pageHeight / safeContainerHeight;

  const x = Number((Number(signaturePosition.left) * scaleX).toFixed(2));
  const y = Number((pageHeight - ((Number(signaturePosition.top) + Number(signaturePosition.height || 0)) * scaleY)).toFixed(2));
  const width = Number((Number(signaturePosition.width || 0) * scaleX).toFixed(2));
  const height = Number((Number(signaturePosition.height || 0) * scaleY).toFixed(2));

  return {
    x,
    y,
    width,
    height,
  };
}

async function buildSignedDocumentBuffer({ originalUrl, signatureUrl, nomeAssinatura, signaturePosition = { x: 0.76, y: 0.84 } }) {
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
      const resolvedPlacement = normalizeSignaturePosition({
        signaturePosition,
        pageWidth,
        pageHeight,
        defaultWidth: signatureWidth,
        defaultHeight: signatureHeight,
      });

      const pdfDrawPlacement = buildPdfImagePlacement({
        signaturePosition: {
          x: Number(signaturePosition?.x ?? resolvedPlacement.x),
          y: Number(signaturePosition?.y ?? resolvedPlacement.y),
          width: Number(signaturePosition?.width ?? resolvedPlacement.width),
          height: Number(signaturePosition?.height ?? resolvedPlacement.height),
        },
        pageWidth,
        pageHeight,
        containerWidth: pageWidth,
        containerHeight: pageHeight,
      });

      page.drawImage(image, {
        x: pdfDrawPlacement.x,
        y: pdfDrawPlacement.y,
        width: pdfDrawPlacement.width,
        height: pdfDrawPlacement.height,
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
            signaturePosition: {
              x: Number(body.assinatura_posicao_x ?? body.signature_position?.x ?? 0.72),
              y: Number(body.assinatura_posicao_y ?? body.signature_position?.y ?? 0.82),
              width: Number(body.assinatura_largura ?? body.signature_position?.width ?? 0),
              height: Number(body.assinatura_altura ?? body.signature_position?.height ?? 0),
            },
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
