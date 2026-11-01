'use client';

import { useCallback, useEffect, useState } from 'react';
import Badge from '@/components/Badge';
import ColaboradorShell from '@/components/ColaboradorShell';
import { formatDateTime } from '@/lib/dates';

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
    setAssinando(item);
    setError('');
  };

  const handleAssinarDocumento = async () => {
    if (!assinando) return;
    setAssinandoBusy(true);
    setError('');

    try {
      const payload = {
        status_leitura: 'Lido',
        assinado_em: new Date().toISOString(),
        arquivo_url: assinando.arquivo_url,
        observacao: `Assinado eletronicamente pelo colaborador ${usuario?.nome_completo || 'colaborador'} em ${new Date().toISOString()} no final do documento.`,
        assinar_documento: true,
        assinatura_digital_url: usuario?.assinatura_digital_url || null,
        nome_assinatura: usuario?.nome_assinatura || usuario?.nome_completo || 'Colaborador',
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

      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500">
            Nenhum documento ainda.
          </p>
        ) : (
          items.map((item) => {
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
          <div className="w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-lg font-extrabold">Assinar documento</h3>
                <p className="text-sm text-slate-500">A assinatura será fixada no final do documento PDF.</p>
              </div>
              <button type="button" className="btn-ghost" onClick={() => setAssinando(null)}>
                Fechar
              </button>
            </div>

            <div className="bg-slate-100 p-4">
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <iframe src={assinando.arquivo_url} title={assinando.titulo_documento} className="h-[70vh] w-full bg-white" />

                {usuario?.assinatura_digital_url ? (
                  <div className="absolute bottom-4 right-4 z-10 w-40 rounded-xl border border-ivm-blue/30 bg-white/85 p-2 shadow-lg backdrop-blur-sm">
                    <img src={usuario.assinatura_digital_url} alt="Assinatura" className="h-12 w-full object-contain" />
                  </div>
                ) : (
                  <div className="absolute bottom-4 right-4 z-10 rounded-full bg-white px-3 py-2 text-sm font-bold text-slate-600 shadow-lg">
                    Assinatura do onboarding não cadastrada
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
