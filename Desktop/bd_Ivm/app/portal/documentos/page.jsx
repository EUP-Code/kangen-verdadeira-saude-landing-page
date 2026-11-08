'use client';

import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Badge from '@/components/Badge';
import ColaboradorShell from '@/components/ColaboradorShell';
import { formatDateTime } from '@/lib/dates';

const PDFJS_VERSION = '6.4.299';
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/legacy/build/pdf.worker.min.mjs`;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const SIGNATURE_DEFAULT_SIZE = {
  width: 220,
  height: 70,
};

function clampRectToPage(rect, pageSize) {
  if (!pageSize || !pageSize.width || !pageSize.height) {
    return rect;
  }

  const width = clamp(Number(rect.width) || SIGNATURE_DEFAULT_SIZE.width, 60, pageSize.width);
  const height = clamp(Number(rect.height) || SIGNATURE_DEFAULT_SIZE.height, 28, pageSize.height);

  return {
    left: clamp(Number(rect.left) || 0, 0, Math.max(0, pageSize.width - width)),
    top: clamp(Number(rect.top) || 0, 0, Math.max(0, pageSize.height - height)),
    width,
    height,
  };
}

function convertDomRectToPdfPlacement({ rect, pageWidthCss, pageHeightCss, pageSizeInPoints }) {
  if (!pageWidthCss || !pageHeightCss || !pageSizeInPoints) {
    return {
      x: 0,
      y: 0,
      width: rect.width,
      height: rect.height,
    };
  }

  const containerWidth = Number(pageWidthCss) || 1;
  const containerHeight = Number(pageHeightCss) || 1;
  const pdfWidth = Number(pageSizeInPoints.width) || containerWidth;
  const pdfHeight = Number(pageSizeInPoints.height) || containerHeight;

  const scaleX = pdfWidth / containerWidth;
  const scaleY = pdfHeight / containerHeight;

  const finalX = Number((rect.left * scaleX).toFixed(2));
  const finalY = Number((pdfHeight - ((rect.top + rect.height) * scaleY)).toFixed(2));
  const finalWidth = Number((rect.width * scaleX).toFixed(2));
  const finalHeight = Number((rect.height * scaleY).toFixed(2));

  return {
    x: finalX,
    y: finalY,
    width: finalWidth,
    height: finalHeight,
  };
}

function SignaturePlacementEditor({ pageSize, signatureRect, onChange, signatureUrl, pageSurfaceRef, pageCanvasRef }) {
  const dragRef = useRef(null);

  const updateRect = (nextRect) => {
    const bounded = clampRectToPage(nextRect, pageSize);
    onChange({
      left: Math.round(bounded.left),
      top: Math.round(bounded.top),
      width: Math.round(bounded.width),
      height: Math.round(bounded.height),
    });
  };

  const handlePointerMove = (event) => {
    const state = dragRef.current;
    if (!state) return;

    const pageRect = (pageCanvasRef?.current || pageSurfaceRef?.current)?.getBoundingClientRect();
    if (!pageRect) return;

    const localX = event.clientX - pageRect.left;
    const localY = event.clientY - pageRect.top;
    const deltaX = localX - state.startLocalX;
    const deltaY = localY - state.startLocalY;

    if (state.mode === 'move') {
      updateRect({
        ...state.startRect,
        left: localX - state.pointerOffsetX,
        top: localY - state.pointerOffsetY,
      });
      return;
    }

    const nextWidth = clamp(state.startRect.width + deltaX, 60, pageSize.width - state.startRect.left);
    const nextHeight = clamp(nextWidth / 3.2, 28, pageSize.height - state.startRect.top);

    updateRect({
      ...state.startRect,
      width: nextWidth,
      height: nextHeight,
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      className="absolute inset-0"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{ width: pageSize.width || '100%', height: pageSize.height || '100%' }}
    >
      <div
        className="absolute z-10 rounded-2xl border border-ivm-blue/40 bg-white/80 shadow-lg backdrop-blur-sm"
        style={{
          left: signatureRect.left,
          top: signatureRect.top,
          width: signatureRect.width,
          height: signatureRect.height,
          cursor: 'move',
          touchAction: 'none',
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.setPointerCapture?.(event.pointerId);

          const pageRect = (pageCanvasRef?.current || pageSurfaceRef?.current)?.getBoundingClientRect();
          const localX = pageRect ? event.clientX - pageRect.left : 0;
          const localY = pageRect ? event.clientY - pageRect.top : 0;
          dragRef.current = {
            mode: 'move',
            startLocalX: localX,
            startLocalY: localY,
            pointerOffsetX: localX - signatureRect.left,
            pointerOffsetY: localY - signatureRect.top,
            startRect: signatureRect,
          };
        }}
      >
        <div className="pointer-events-none flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-white/70 px-2">
          <img src={signatureUrl} alt="Assinatura" className="h-full w-full object-contain" draggable={false} />
        </div>

        <div
          className="absolute bottom-1.5 right-1.5 rounded-md border-2 border-white bg-slate-900 shadow-md"
          style={{ width: 12, height: 12, cursor: 'nwse-resize' }}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.setPointerCapture?.(event.pointerId);

            const pageRect = (pageCanvasRef?.current || pageSurfaceRef?.current)?.getBoundingClientRect();
            const localX = pageRect ? event.clientX - pageRect.left : 0;
            const localY = pageRect ? event.clientY - pageRect.top : 0;
            dragRef.current = {
              mode: 'resize',
              startLocalX: localX,
              startLocalY: localY,
              pointerOffsetX: localX - signatureRect.left,
              pointerOffsetY: localY - signatureRect.top,
              startRect: signatureRect,
            };
          }}
        />
      </div>
    </div>
  );
}

function PdfDocumentPreview({ src, signatureUrl, signatureRect, onSignatureRectChange, onPagePdfSizeChange, pageNumber = 1, pageSurfaceRef, pageCanvasRef }) {
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const renderTaskRef = useRef(null);
  const onPagePdfSizeChangeRef = useRef(onPagePdfSizeChange);
  const [pageRenderSize, setPageRenderSize] = useState({ width: 595, height: 842 });
  const [pageDisplaySize, setPageDisplaySize] = useState({ width: 595, height: 842 });
  const [pagePdfSize, setPagePdfSize] = useState({ width: 595, height: 842 });
  const [renderError, setRenderError] = useState('');

  useEffect(() => {
    onPagePdfSizeChangeRef.current = onPagePdfSizeChange;
  }, [onPagePdfSizeChange]);

  useEffect(() => {
    if (!src) return;

    let active = true;
    const renderPdf = async () => {
      setRenderError('');
      const response = await fetch(src, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Não foi possível carregar o documento (HTTP ${response.status}).`);
      }

      const buffer = await response.arrayBuffer();
      if (!buffer.byteLength) {
        throw new Error('O documento recebido está vazio.');
      }

      const loadingTask = pdfjsLib.getDocument({
        data: buffer,
        isEvalSupported: false,
      });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1.15 });
      const canvas = canvasRef.current;
      if (!canvas || !active) return;

      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Não foi possível preparar a área de visualização do PDF.');

      renderTaskRef.current?.cancel();
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      canvas.style.display = 'block';
      canvas.style.background = 'white';
      canvas.style.objectFit = 'contain';

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      const renderTask = page.render({ canvasContext: context, viewport });
      renderTaskRef.current = renderTask;
      await renderTask.promise;
      if (!active) return;

      const nextPageSize = { width: canvas.width || viewport.width, height: canvas.height || viewport.height };
      const nextPdfSize = { width: baseViewport.width, height: baseViewport.height };
      setPageRenderSize(nextPageSize);
      setPageDisplaySize(nextPageSize);
      setPagePdfSize(nextPdfSize);
      onPagePdfSizeChangeRef.current?.(nextPdfSize);
    };

    renderPdf().catch((renderErrorValue) => {
      if (!active || renderErrorValue?.name === 'RenderingCancelledException') return;
      setRenderError(renderErrorValue?.message || 'Não foi possível renderizar o PDF.');
    });
    return () => {
      active = false;
      renderTaskRef.current?.cancel();
    };
  }, [pageNumber, src]);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return undefined;

    const updateDisplaySize = () => {
      const availableWidth = Math.max(1, preview.clientWidth - 16);
      const width = Math.min(pageRenderSize.width, availableWidth);
      const scale = width / pageRenderSize.width;
      setPageDisplaySize({
        width,
        height: pageRenderSize.height * scale,
      });
    };

    updateDisplaySize();
    const observer = new ResizeObserver(updateDisplaySize);
    observer.observe(preview);
    return () => observer.disconnect();
  }, [pageRenderSize]);

  const safeSignatureRect = clampRectToPage(signatureRect, pageDisplaySize);
  const livePlacement = convertDomRectToPdfPlacement({
    rect: safeSignatureRect,
    pageWidthCss: pageDisplaySize.width,
    pageHeightCss: pageDisplaySize.height,
    pageSizeInPoints: pagePdfSize,
  });

  return (
    <div
      ref={previewRef}
      className="relative mx-auto overflow-auto rounded-2xl border border-slate-200 bg-slate-100"
      style={{ maxWidth: `${pageRenderSize.width + 16}px`, maxHeight: '75vh', width: '100%', padding: '8px' }}
    >
      <div
        ref={pageSurfaceRef}
        className="relative"
        style={{
          width: pageDisplaySize.width,
          height: pageDisplaySize.height,
        }}
      >
        <canvas ref={(node) => {
          canvasRef.current = node;
          if (pageCanvasRef) pageCanvasRef.current = node;
        }} className="block bg-white" style={{ width: pageDisplaySize.width, height: pageDisplaySize.height }} />

        {renderError ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white p-6 text-center text-sm font-semibold text-red-600">
            {renderError}
          </div>
        ) : null}

        <div
          className="pointer-events-none absolute left-2 top-2 z-20 rounded-full border border-slate-200 bg-white/90 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-700 shadow-sm"
          style={{ transform: 'translateZ(0)' }}
        >
          PDF: X {livePlacement.x.toFixed(1)} · Y {livePlacement.y.toFixed(1)}
        </div>

        <SignaturePlacementEditor
          pageSize={pageDisplaySize}
          signatureRect={safeSignatureRect}
          onChange={onSignatureRectChange}
          signatureUrl={signatureUrl}
          pageSurfaceRef={pageSurfaceRef}
          pageCanvasRef={pageCanvasRef}
        />
      </div>
    </div>
  );
}

/**
 * Repositório de documentos do colaborador com upload direto e assinatura eletrônica.
 */
export default function PortalDocumentosPage() {
  const [items, setItems] = useState([]);
  const [titulo, setTitulo] = useState('');
  const [usuario, setUsuario] = useState(null);
  const [assinando, setAssinando] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [assinandoBusy, setAssinandoBusy] = useState(false);
  const [busca, setBusca] = useState('');
  const [dataFiltro, setDataFiltro] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('todos');
  const [assinaturaRect, setAssinaturaRect] = useState({
    left: 140,
    top: 540,
    width: 220,
    height: 70,
  });
  const [assinaturaPdfPlacement, setAssinaturaPdfPlacement] = useState({
    x: 0,
    y: 0,
    width: 220,
    height: 70,
  });
  const pageSurfaceRef = useRef(null);
  const pageCanvasRef = useRef(null);
  const pdfPageSizeRef = useRef({ width: 595, height: 842 });

  const load = useCallback(async () => {
    const response = await fetch('/api/documentos');
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Falha ao carregar documentos.');
      return;
    }
    setItems(data.items || []);
  }, []);

  const loadUsuario = useCallback(async () => {
    const response = await fetch('/api/auth/me');
    const data = await response.json();
    if (response.ok) setUsuario(data.user || null);
  }, []);

  useEffect(() => {
    load();
    loadUsuario();
  }, [load, loadUsuario]);

  const filteredItems = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return items.filter((item) => {
      const matchesBusca = !termo
        || [item.titulo_documento, item.observacao, item.enviado_por].some((valor) => String(valor || '').toLowerCase().includes(termo));
      const matchesData = !dataFiltro || String(item.criado_em || '').slice(0, 10) === dataFiltro;
      const isAssinado = Boolean(item.assinado_em);
      const matchesStatus =
        statusFiltro === 'todos'
          || (statusFiltro === 'assinado' ? isAssinado : !isAssinado);

      return matchesBusca && matchesData && matchesStatus;
    });
  }, [items, busca, dataFiltro, statusFiltro]);

  const handleUploadFile = async (file, kind = 'documento') => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    const response = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Falha no upload.');
    return data.url;
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    const file = event.target.arquivo.files?.[0];
    if (!titulo.trim() || !file) {
      setError('Informe o título e selecione o arquivo.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const url = await handleUploadFile(file);
      const response = await fetch('/api/documentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo_documento: titulo.trim(), arquivo_url: url }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Não foi possível enviar.');
        return;
      }
      setTitulo('');
      event.target.reset();
      load();
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAttach = async (id, file) => {
    if (!file) return;
    setError('');
    try {
      const url = await handleUploadFile(file);
      const response = await fetch(`/api/documentos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arquivo_url: url }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Não foi possível anexar.');
        return;
      }
      load();
    } catch (uploadError) {
      setError(uploadError.message);
    }
  };

  const handleMarcarLeitura = async (id) => {
    setError('');
    const response = await fetch(`/api/documentos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status_leitura: 'Lido' }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Não foi possível registrar a leitura.');
      return;
    }
    setItems((prev) => prev.map((item) => (
      item.id === id ? { ...item, status_leitura: 'Lido', assinado_em: item.assinado_em || new Date().toISOString() } : item
    )));
    load();
  };

  const handleStartAssinatura = (item) => {
    if (!item.arquivo_url) {
      setError('Este documento ainda não possui arquivo para assinar.');
      return;
    }
    if (!usuario?.assinatura_digital_url) {
      setError('A assinatura eletrônica cadastrada no onboarding ainda não foi registrada.');
      return;
    }
    setAssinaturaRect({ left: 140, top: 540, width: 220, height: 70 });
    setAssinando(item);
    setError('');
  };

  const handleAssinarDocumento = async () => {
    if (!assinando) return;
    setAssinandoBusy(true);
    setError('');

    try {
      const pageRect = (pageSurfaceRef.current || pageCanvasRef.current)?.getBoundingClientRect();
      const pageWidthCss = pageRect?.width || 595;
      const pageHeightCss = pageRect?.height || 842;
      const pdfWidth = pdfPageSizeRef.current?.width || pageWidthCss;
      const pdfHeight = pdfPageSizeRef.current?.height || pageHeightCss;
      const placement = convertDomRectToPdfPlacement({
        rect: assinaturaRect,
        pageWidthCss,
        pageHeightCss,
        pageSizeInPoints: { width: pdfWidth, height: pdfHeight },
      });

      const payload = {
        status_leitura: 'Lido',
        assinado_em: new Date().toISOString(),
        arquivo_url: assinando.arquivo_url,
        observacao: `Assinado eletronicamente pelo colaborador ${usuario?.nome_completo || 'colaborador'} em ${new Date().toISOString()} na posição escolhida no documento.`,
        assinar_documento: true,
        assinatura_digital_url: usuario?.assinatura_digital_url || null,
        nome_assinatura: usuario?.nome_assinatura || usuario?.nome_completo || 'Colaborador',
        assinatura_posicao_x: placement.x,
        assinatura_posicao_y: placement.y,
        assinatura_largura: placement.width,
        assinatura_altura: placement.height,
        assinatura_pagina: 1,
      };

      const response = await fetch(`/api/documentos/${assinando.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Não foi possível assinar o documento.');
        return;
      }
      setAssinando(null);
      load();
    } catch (submitError) {
      setError(submitError.message || 'Falha ao assinar.');
    } finally {
      setAssinandoBusy(false);
    }
  };

  return (
    <ColaboradorShell title="Meus documentos">
      <form onSubmit={handleCreate} className="card mb-6 grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <div>
          <label htmlFor="titulo">Enviar um documento</label>
          <input id="titulo" value={titulo} onChange={(event) => setTitulo(event.target.value)} placeholder="Ex.: Comprovante de residência" />
        </div>
        <div>
          <label htmlFor="arquivo">Arquivo</label>
          <input id="arquivo" name="arquivo" type="file" accept="image/*,.pdf,.doc,.docx" />
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </form>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <div className="card mb-4 grid gap-3 p-4 md:grid-cols-[1.3fr_0.8fr_0.8fr]">
        <div>
          <label htmlFor="busca-documentos" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Buscar
          </label>
          <input
            id="busca-documentos"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome do documento"
          />
        </div>

        <div>
          <label htmlFor="data-documentos" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Data
          </label>
          <input id="data-documentos" type="date" value={dataFiltro} onChange={(event) => setDataFiltro(event.target.value)} />
        </div>

        <div>
          <label htmlFor="status-documentos" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status
          </label>
          <select id="status-documentos" value={statusFiltro} onChange={(event) => setStatusFiltro(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="assinado">Assinados</option>
            <option value="nao-assinado">Não assinados</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500">
            Nenhum documento encontrado com os filtros atuais.
          </p>
        ) : (
          filteredItems.map((item) => {
            const exigeAssinatura = Boolean(item.requer_assinatura);
            const jaLeu = item.status_leitura === 'Lido';

            return (
              <article key={item.id} className="card flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold">{item.titulo_documento}</p>
                  <p className="text-xs text-slate-500">
                    {item.enviado_por} · {formatDateTime(item.criado_em)}
                  </p>
                  {item.observacao ? <p className="mt-1 text-xs text-slate-500">{item.observacao}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{item.status}</Badge>
                  {item.arquivo_url ? (
                    <>
                      <a href={item.arquivo_url} target="_blank" rel="noreferrer" className="btn-secondary">
                        Ver arquivo
                      </a>
                      {exigeAssinatura ? (
                        <button type="button" className={`btn-primary ${jaLeu ? 'opacity-80' : ''}`} onClick={() => handleStartAssinatura(item)}>
                          {jaLeu ? 'Assinado' : 'Assinar'}
                        </button>
                      ) : (
                        <button type="button" className={`btn-secondary ${jaLeu ? 'opacity-80' : ''}`} onClick={() => handleMarcarLeitura(item.id)}>
                          {jaLeu ? 'Lido' : 'Marcar como lido'}
                        </button>
                      )}
                    </>
                  ) : (
                    <label className="btn-primary cursor-pointer">
                      Anexar
                      <input
                        type="file"
                        className="hidden"
                        onChange={(event) => handleAttach(item.id, event.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {assinando ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-lg font-extrabold">Assinar documento</h3>
                <p className="text-sm text-slate-500">A assinatura será fixada na parte inferior esquerda do documento PDF.</p>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setAssinando(null)}>
                Fechar
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4">
              <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                <span>Arraste e redimensione a assinatura dentro da página do documento.</span>
                <span className="font-semibold text-ivm-blue">
                  {`X ${assinaturaPdfPlacement.x.toFixed(1)} · Y ${assinaturaPdfPlacement.y.toFixed(1)}`}
                </span>
              </div>

              <div className="relative overflow-auto rounded-2xl border border-slate-200 bg-slate-100 p-2" style={{ maxHeight: '78vh' }}>
                {usuario?.assinatura_digital_url ? (
                  <PdfDocumentPreview
                    src={assinando.arquivo_url}
                    signatureUrl={usuario.assinatura_digital_url}
                    signatureRect={assinaturaRect}
                    onSignatureRectChange={(nextRect) => {
                      setAssinaturaRect(nextRect);
                      const pageRect = (pageSurfaceRef.current || pageCanvasRef.current)?.getBoundingClientRect();
                      const pageWidthCss = pageRect?.width || 595;
                      const pageHeightCss = pageRect?.height || 842;
                      const pdfWidth = pdfPageSizeRef.current?.width || pageWidthCss;
                      const pdfHeight = pdfPageSizeRef.current?.height || pageHeightCss;
                      const placement = convertDomRectToPdfPlacement({
                        rect: nextRect,
                        pageWidthCss,
                        pageHeightCss,
                        pageSizeInPoints: { width: pdfWidth, height: pdfHeight },
                      });
                      setAssinaturaPdfPlacement(placement);
                    }}
                    onPagePdfSizeChange={(nextSize) => {
                      pdfPageSizeRef.current = nextSize;
                    }}
                    pageSurfaceRef={pageSurfaceRef}
                    pageCanvasRef={pageCanvasRef}
                    pageNumber={1}
                  />
                ) : (
                  <div className="flex min-h-[70vh] items-center justify-center bg-white">
                    <div className="rounded-full bg-white px-3 py-2 text-sm font-bold text-slate-600 shadow-lg">
                      Assinatura do onboarding não cadastrada
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 bg-white px-5 py-4">
              <button type="button" className="btn-secondary" onClick={() => setAssinando(null)}>
                Cancelar
              </button>
              <button type="button" className="btn-primary" disabled={assinandoBusy} onClick={handleAssinarDocumento}>
                {assinandoBusy ? 'Enviando…' : 'Assinar e enviar ao RH'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ColaboradorShell>
  );
}
