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
  const [mode, setMode] = useState('arquivo');
  const [nome, setNome] = useState(nomeSugerido);
  const [hasInk, setHasInk] = useState(false);

  // Fluxo de cadastro da assinatura eletrônica: oferta apenas o upload da imagem
  // da assinatura, sem desenho direto na tela.

  useEffect(() => {
    setNome(nomeSugerido);
  }, [nomeSugerido]);

  useEffect(() => {
    if (mode === 'arquivo') {
      emitEmpty();
    }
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

  const handleClear = () => {
    uploadedFileDataUrlRef.current = null;
    setHasInk(false);
    emitEmpty();
  };

  const syncName = (nextName, dataUrlOverride) => {
    const value = nextName.trim();
    const nextDataUrl = dataUrlOverride ?? uploadedFileDataUrlRef.current;

    onSignatureChange({
      dataUrl: value && nextDataUrl ? nextDataUrl : null,
      tipo: 'arquivo',
      nome: value || nomeSugerido || '',
      empty: !value || !nextDataUrl,
    });
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const nextDataUrl = String(reader.result || '');
      uploadedFileDataUrlRef.current = nextDataUrl;
      setHasInk(true);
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
        <button type="button" className="btn-ghost ml-auto text-xs" onClick={handleClear}>
          Limpar
        </button>
      </div>

      <div>
        <label htmlFor="nome_assinatura">Nome completo para a assinatura</label>
        <input
          id="nome_assinatura"
          value={nome}
          onChange={(event) => {
            const value = event.target.value;
            setNome(value);
            syncName(value, uploadedFileDataUrlRef.current);
          }}
          required
        />
      </div>

      <div className="rounded-2xl border-2 border-dashed border-ivm-blue/20 bg-slate-50 p-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 text-center text-sm text-slate-600">
          <span className="rounded-full bg-ivm-orange px-3 py-1.5 font-bold text-white">Selecionar imagem da assinatura</span>
          <span>PNG, JPG ou WEBP</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>
      <p className="text-xs text-slate-500">
        Faça upload da imagem da assinatura para registrar o aceite eletrônico.
        {hasInk ? ' Assinatura carregada.' : ''}
      </p>
    </div>
  );
}
