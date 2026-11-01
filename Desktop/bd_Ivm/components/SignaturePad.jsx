'use client';

import { useEffect, useRef, useState } from 'react';

const CANVAS_WIDTH = 720;
const CANVAS_HEIGHT = 220;

/**
 * Assinatura eletrônica: desenho em canvas ou nome digitado (renderizado em PNG).
 * @param {{
 *  nomeSugerido?: string,
 *  onSignatureChange: (payload: { dataUrl: string | null, tipo: 'desenho' | 'digitada' | 'arquivo', nome: string, empty: boolean }) => void
 * }} props
 */
export default function SignaturePad({ nomeSugerido = '', onSignatureChange }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  const uploadedFileDataUrlRef = useRef(null);
  const [mode, setMode] = useState('desenho');
  const [nome, setNome] = useState(nomeSugerido);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    setNome(nomeSugerido);
  }, [nomeSugerido]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    clearCanvas(ctx, canvas);
    emitEmpty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const emit = (dataUrl, empty) => {
    onSignatureChange({
      dataUrl: empty ? null : dataUrl,
      tipo: mode,
      nome: nome.trim(),
      empty,
    });
  };

  const emitEmpty = () => emit(null, true);

  const handlePointerDown = (event) => {
    if (mode !== 'desenho') return;
    const point = getPoint(event);
    drawing.current = true;
    last.current = point;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!drawing.current || mode !== 'desenho') return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const point = getPoint(event);
    ctx.strokeStyle = '#152C3D';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    last.current = point;
    setHasInk(true);
    emit(canvas.toDataURL('image/png'), false);
  };

  const handlePointerUp = () => {
    drawing.current = false;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    clearCanvas(canvas.getContext('2d'), canvas);
    uploadedFileDataUrlRef.current = null;
    setHasInk(false);
    emitEmpty();
  };

  const syncName = (nextName, dataUrlOverride) => {
    const value = nextName.trim();
    const nextDataUrl =
      dataUrlOverride ??
      (mode === 'digitada' ? canvasRef.current?.toDataURL('image/png') : uploadedFileDataUrlRef.current);

    onSignatureChange({
      dataUrl: value && nextDataUrl ? nextDataUrl : null,
      tipo: mode,
      nome: value || nomeSugerido || '',
      empty: !value || !nextDataUrl,
    });
  };

  const handleTypedName = (event) => {
    const value = event.target.value;
    setNome(value);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    clearCanvas(ctx, canvas);
    const trimmed = value.trim();
    if (!trimmed) {
      setHasInk(false);
      emitEmpty();
      return;
    }
    ctx.fillStyle = '#152C3D';
    ctx.font = 'italic 42px "Segoe Script", "Brush Script MT", cursive';
    ctx.textBaseline = 'middle';
    ctx.fillText(trimmed, 36, CANVAS_HEIGHT / 2);
    setHasInk(true);
    syncName(value, canvas.toDataURL('image/png'));
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const nextDataUrl = String(reader.result || '');
      uploadedFileDataUrlRef.current = nextDataUrl;
      setHasInk(true);
      setMode('arquivo');
      const nextName = (nome || nomeSugerido || 'Assinatura do colaborador').trim();
      setNome(nextName);
      onSignatureChange({
        dataUrl: nextDataUrl,
        tipo: 'arquivo',
        nome: nextName,
        empty: false,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-full px-3 py-1.5 text-xs font-bold ${mode === 'desenho' ? 'bg-ivm-orange text-white' : 'bg-slate-100 text-slate-600'}`}
          onClick={() => setMode('desenho')}
        >
          Desenhar assinatura
        </button>
        <button
          type="button"
          className={`rounded-full px-3 py-1.5 text-xs font-bold ${mode === 'digitada' ? 'bg-ivm-orange text-white' : 'bg-slate-100 text-slate-600'}`}
          onClick={() => setMode('digitada')}
        >
          Digitar nome
        </button>
        <button
          type="button"
          className={`rounded-full px-3 py-1.5 text-xs font-bold ${mode === 'arquivo' ? 'bg-ivm-orange text-white' : 'bg-slate-100 text-slate-600'}`}
          onClick={() => setMode('arquivo')}
        >
          Enviar arquivo
        </button>
        <button type="button" className="btn-ghost ml-auto text-xs" onClick={handleClear}>
          Limpar
        </button>
      </div>

      {(mode === 'digitada' || mode === 'arquivo') ? (
        <div>
          <label htmlFor="nome_assinatura">Nome completo para a assinatura</label>
          <input
            id="nome_assinatura"
            value={nome}
            onChange={(event) => {
              const value = event.target.value;
              setNome(value);
              if (mode === 'arquivo') {
                const nextDataUrl = uploadedFileDataUrlRef.current;
                onSignatureChange({
                  dataUrl: value.trim() && nextDataUrl ? nextDataUrl : null,
                  tipo: 'arquivo',
                  nome: value.trim(),
                  empty: !value.trim() || !nextDataUrl,
                });
                return;
              }
              syncName(value, canvasRef.current?.toDataURL('image/png'));
            }}
            required
          />
        </div>
      ) : null}

      {mode === 'arquivo' ? (
        <div className="rounded-2xl border-2 border-dashed border-ivm-blue/20 bg-slate-50 p-4">
          <label className="flex cursor-pointer flex-col items-center gap-2 text-center text-sm text-slate-600">
            <span className="rounded-full bg-ivm-orange px-3 py-1.5 font-bold text-white">Selecionar imagem da assinatura</span>
            <span>PNG, JPG ou WEBP</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileUpload} />
          </label>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border-2 border-dashed border-ivm-blue/20 bg-white">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="h-44 w-full touch-none bg-[linear-gradient(transparent_95%,#F4B41A33_95%),linear-gradient(#e2e8f0_1px,transparent_1px)] bg-[length:100%_32px]"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />
        </div>
      )}
      <p className="text-xs text-slate-500">
        {mode === 'desenho'
          ? 'Desenhe com o mouse ou o dedo no recorte acima. A imagem será convertida em PNG e armazenada com segurança.'
          : mode === 'digitada'
            ? 'O nome digitado será convertido em imagem de assinatura e vinculado ao seu aceite.'
            : 'Faça upload de sua assinatura em imagem para anexar ao aceite eletrônico. O arquivo será armazenado com segurança.'}
        {hasInk ? ' Assinatura capturada.' : ''}
      </p>
    </div>
  );
}

function getPoint(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  const scaleX = CANVAS_WIDTH / rect.width;
  const scaleY = CANVAS_HEIGHT / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function clearCanvas(ctx, canvas) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
