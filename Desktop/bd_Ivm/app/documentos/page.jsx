'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import Badge from '@/components/Badge';
import { STATUS_DOCUMENTO } from '@/lib/constants';
import { formatDateTime } from '@/lib/dates';

/**
 * Gestão e aprovação de documentos enviados pelo RH ou pelo colaborador.
 */
export default function DocumentosRhPage() {
  const [items, setItems] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [status, setStatus] = useState('');
  const [grupoTipoFiltro, setGrupoTipoFiltro] = useState('unidade_de_trabalho');
  const [grupoValorFiltro, setGrupoValorFiltro] = useState('');
  const [opcoesGrupo, setOpcoesGrupo] = useState([]);
  const [opcoesGrupoFormulario, setOpcoesGrupoFormulario] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    colaborador_id: '',
    titulo_documento: '',
    observacao: '',
    requer_assinatura: true,
    destino: 'individual',
    grupo_tipo: 'unidade_de_trabalho',
    grupo_valor: '',
  });
  const [busy, setBusy] = useState(false);

  const loadColaboradores = useCallback(async () => {
    const response = await fetch('/api/colaboradores?page=1&pageSize=200');
    const data = await response.json();
    setColaboradores(data.items || []);
  }, []);

  const limparFiltros = () => {
    setStatus('');
    setGrupoTipoFiltro('unidade_de_trabalho');
    setGrupoValorFiltro('');
  };

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (grupoTipoFiltro && grupoValorFiltro) {
      params.set('grupo_tipo', grupoTipoFiltro);
      params.set('grupo_valor', grupoValorFiltro);
    }

    const response = await fetch(`/api/documentos?${params.toString()}`);
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Falha ao carregar.');
      return;
    }
    setItems(data.items || []);
  }, [status, grupoTipoFiltro, grupoValorFiltro]);

  useEffect(() => {
    loadColaboradores();
  }, [loadColaboradores]);

  useEffect(() => {
    const valores = [...new Set(colaboradores.map((item) => item[grupoTipoFiltro]).filter(Boolean))].sort();
    setOpcoesGrupo(valores);
    setGrupoValorFiltro((prev) => (prev && valores.includes(prev) ? prev : ''));
  }, [colaboradores, grupoTipoFiltro]);

  useEffect(() => {
    const valores = [...new Set(colaboradores.map((item) => item[form.grupo_tipo]).filter(Boolean))].sort();
    setOpcoesGrupoFormulario(valores);
    setForm((prev) => ({
      ...prev,
      grupo_valor: prev.grupo_valor && valores.includes(prev.grupo_valor) ? prev.grupo_valor : '',
    }));
  }, [colaboradores, form.grupo_tipo]);

  useEffect(() => {
    load();
  }, [load]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const file = event.target.arquivo.files?.[0];
    let arquivo_url = '';
    try {
      if (file) {
        const payload = new FormData();
        payload.append('file', file);
        payload.append('kind', 'documento');
        const uploaded = await fetch('/api/upload', { method: 'POST', body: payload });
        const uploadData = await uploaded.json();
        if (!uploaded.ok) throw new Error(uploadData.error || 'Falha no upload.');
        arquivo_url = uploadData.url;
      }

      const payload = {
        ...form,
        arquivo_url,
        requer_assinatura: Boolean(form.requer_assinatura),
      };

      if (form.destino === 'individual') {
        payload.colaborador_id = form.colaborador_id;
      } else {
        payload.colaborador_id = '';
      }

      const response = await fetch('/api/documentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível registrar.');
      setForm({
        colaborador_id: '',
        titulo_documento: '',
        observacao: '',
        requer_assinatura: true,
        destino: 'individual',
        grupo_tipo: 'unidade_de_trabalho',
        grupo_valor: '',
      });
      event.target.reset();
      load();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (id, nextStatus) => {
    const response = await fetch(`/api/documentos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (response.ok) load();
  };

  return (
    <AppShell>
      <h2 className="text-2xl font-extrabold">Gestão documental</h2>
      <p className="mb-6 text-sm text-slate-500">Solicite, anexe e aprove documentos dos colaboradores.</p>

      <form onSubmit={handleCreate} className="card mb-6 grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label htmlFor="destino">Enviar para</label>
          <select
            id="destino"
            name="destino"
            value={form.destino}
            onChange={(event) => setForm((prev) => ({ ...prev, destino: event.target.value }))}
          >
            <option value="individual">Um colaborador</option>
            <option value="todos">Todos os colaboradores</option>
            <option value="grupo">Grupo de colaboradores</option>
          </select>
        </div>

        {form.destino === 'individual' ? (
          <div>
            <label htmlFor="colaborador_id">Colaborador</label>
            <select id="colaborador_id" name="colaborador_id" value={form.colaborador_id} onChange={handleChange} required>
              <option value="">Selecione</option>
              {colaboradores.map((item) => (
                <option key={item.id} value={item.id}>{item.nome_completo}</option>
              ))}
            </select>
          </div>
        ) : null}

        {form.destino === 'grupo' ? (
          <>
            <div>
              <label htmlFor="grupo_tipo">Agrupar por</label>
              <select
                id="grupo_tipo"
                name="grupo_tipo"
                value={form.grupo_tipo}
                onChange={handleChange}
              >
                <option value="departamento">Departamento</option>
                <option value="unidade_de_trabalho">Unidade</option>
              </select>
            </div>
            <div>
              <label htmlFor="grupo_valor">Valor do grupo</label>
              <select
                id="grupo_valor"
                name="grupo_valor"
                value={form.grupo_valor}
                onChange={handleChange}
                required={form.destino === 'grupo'}
              >
                <option value="">Selecione</option>
                {opcoesGrupoFormulario.map((valor) => (
                  <option key={valor} value={valor}>{valor}</option>
                ))}
              </select>
            </div>
          </>
        ) : null}

        <div>
          <label htmlFor="titulo_documento">Título / solicitação</label>
          <input id="titulo_documento" name="titulo_documento" value={form.titulo_documento} onChange={handleChange} required />
        </div>
        <div>
          <label htmlFor="observacao">Observação</label>
          <input id="observacao" name="observacao" value={form.observacao} onChange={handleChange} />
        </div>
        <div>
          <label htmlFor="arquivo">Arquivo (opcional — deixe vazio para apenas solicitar)</label>
          <input id="arquivo" name="arquivo" type="file" accept="image/*,.pdf,.doc,.docx" />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
          <input
            type="checkbox"
            checked={Boolean(form.requer_assinatura)}
            onChange={(event) => setForm((prev) => ({ ...prev, requer_assinatura: event.target.checked }))}
          />
          Exigir assinatura do colaborador
        </label>
        <button type="submit" className="btn-primary md:col-span-2 w-fit" disabled={busy}>
          {busy ? 'Salvando…' : 'Registrar documento'}
        </button>
      </form>

      <div className="mb-4 grid gap-4 md:grid-cols-4">
        <div>
          <label htmlFor="status">Filtrar status</label>
          <select id="status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Todos</option>
            {STATUS_DOCUMENTO.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="grupo_tipo_filtro">Agrupar por</label>
          <select
            id="grupo_tipo_filtro"
            value={grupoTipoFiltro}
            onChange={(event) => setGrupoTipoFiltro(event.target.value)}
          >
            <option value="departamento">Departamento</option>
            <option value="unidade_de_trabalho">Unidade de trabalho</option>
          </select>
        </div>

        <div>
          <label htmlFor="grupo_valor_filtro">Grupo</label>
          <select
            id="grupo_valor_filtro"
            value={grupoValorFiltro}
            onChange={(event) => setGrupoValorFiltro(event.target.value)}
          >
            <option value="">Todos</option>
            {opcoesGrupo.map((valor) => (
              <option key={valor} value={valor}>{valor}</option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button type="button" className="btn-secondary w-full" onClick={limparFiltros}>
            Limpar filtros
          </button>
        </div>
      </div>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <div className="space-y-3">
        {items.map((item) => (
          <article key={item.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{item.titulo_documento}</p>
              <p className="text-xs text-slate-500">
                {item.colaboradores?.nome_completo || 'Colaborador'} · {item.enviado_por} · {formatDateTime(item.criado_em)}
              </p>
              {item.observacao ? <p className="mt-1 text-xs text-slate-500">{item.observacao}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{item.status}</Badge>
              {item.arquivo_url ? (
                <a href={item.arquivo_url} target="_blank" rel="noreferrer" className="btn-secondary">
                  Abrir
                </a>
              ) : (
                <span className="text-xs text-slate-500">Aguardando arquivo</span>
              )}
              <span className="text-xs text-slate-500">
                {item.requer_assinatura ? `Assinatura: ${item.status_leitura || 'Pendente'}` : `Leitura: ${item.status_leitura || 'Pendente'}`}
              </span>
              <select
                value={item.status}
                onChange={(event) => handleStatus(item.id, event.target.value)}
                className="w-auto"
              >
                {STATUS_DOCUMENTO.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
          </article>
        ))}
      </div>
    </AppShell>
  );
}
