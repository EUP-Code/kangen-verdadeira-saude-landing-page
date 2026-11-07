'use client';

import { useEffect, useMemo, useState } from 'react';
import AppShell from '@/components/AppShell';

export default function DocumentosPendenciasPage() {
  const [items, setItems] = useState([]);
  const [colaboradoresMeta, setColaboradoresMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busca, setBusca] = useState('');
  const [filtroUnidade, setFiltroUnidade] = useState('');
  const [filtroCargo, setFiltroCargo] = useState('');
  const [envioStatus, setEnvioStatus] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError('');

        const [documentosResponse, colaboradoresResponse] = await Promise.all([
          fetch('/api/documentos'),
          fetch('/api/colaboradores?page=1&pageSize=500'),
        ]);

        const documentosData = await documentosResponse.json();
        const colaboradoresData = await colaboradoresResponse.json();

        if (!documentosResponse.ok) {
          setError(documentosData.error || 'Falha ao carregar pendências.');
          return;
        }

        if (!colaboradoresResponse.ok) {
          setError(colaboradoresData.error || 'Falha ao carregar colaboradores.');
          return;
        }

        const meta = Object.fromEntries((colaboradoresData.items || []).map((colaborador) => [
          colaborador.id,
          {
            unidade: colaborador.unidade_de_trabalho || 'Sem unidade',
            cargo: colaborador.cargo || 'Sem cargo',
          },
        ]));
        setColaboradoresMeta(meta);

        const pendentes = (documentosData.items || []).filter(
          (item) => item.requer_assinatura && item.status_leitura !== 'Lido' && !item.assinado_em
        );

        const agrupado = Object.values(
          pendentes.reduce((acc, item) => {
            const nome = item.colaboradores?.nome_completo || 'Colaborador sem nome';
            const key = item.colaborador_id || nome;
            if (!acc[key]) {
              acc[key] = {
                id: item.colaborador_id,
                nome,
                unidade: meta[item.colaborador_id]?.unidade || 'Sem unidade',
                cargo: meta[item.colaborador_id]?.cargo || 'Sem cargo',
                documentos: [],
              };
            }

            acc[key].documentos.push({
              id: item.id,
              titulo: item.titulo_documento,
              status: item.status,
              enviadoPor: item.enviado_por,
            });

            return acc;
          }, {})
        ).sort((a, b) => a.nome.localeCompare(b.nome));

        setItems(agrupado);
      } catch (loadError) {
        setError(loadError.message || 'Falha ao carregar pendências.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const opcoesUnidade = useMemo(
    () => [...new Set(items.map((item) => item.unidade).filter(Boolean))].sort(),
    [items]
  );

  const opcoesCargo = useMemo(
    () => [...new Set(items.map((item) => item.cargo).filter(Boolean))].sort(),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((colaborador) => {
      const buscaTexto = busca.trim().toLowerCase();
      const matchesBusca = !buscaTexto || [
        colaborador.nome,
        colaborador.unidade,
        colaborador.cargo,
      ].some((value) => String(value || '').toLowerCase().includes(buscaTexto));

      const matchesUnidade = !filtroUnidade || colaborador.unidade === filtroUnidade;
      const matchesCargo = !filtroCargo || colaborador.cargo === filtroCargo;
      return matchesBusca && matchesUnidade && matchesCargo;
    });
  }, [items, busca, filtroUnidade, filtroCargo]);

  const totalPendencias = useMemo(
    () => filteredItems.reduce((sum, item) => sum + item.documentos.length, 0),
    [filteredItems]
  );

  const handleCobrarAssinatura = async (colaborador) => {
    if (!colaborador?.id) return;

    setEnvioStatus('');
    try {
      const response = await fetch('/api/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: 'Cobrança de assinatura pendente',
          prioridade: 'Importante',
          conteudo: `Olá, ${colaborador.nome}. Há documentos pendentes de assinatura na sua área pessoal. Acesse o painel de documentos e conclua a assinatura para manter seu cadastro em dia.`,
          colaborador_id: colaborador.id,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Falha ao enviar cobrança.');
      }

      setEnvioStatus(`Cobrança enviada para ${colaborador.nome}.`);
    } catch (sendError) {
      setEnvioStatus(sendError.message || 'Não foi possível enviar a cobrança.');
    }
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-700">RH</p>
          <h2 className="text-2xl font-extrabold text-slate-900">Pendências de assinatura</h2>
        </div>

        <div className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800">
          {totalPendencias} pendência{totalPendencias === 1 ? '' : 's'}
        </div>
      </div>

      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <div className="md:col-span-2">
          <label htmlFor="busca-colaborador">Buscar por nome</label>
          <input
            id="busca-colaborador"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome, unidade ou cargo"
          />
        </div>

        <div>
          <label htmlFor="filtro-unidade">Unidade</label>
          <select id="filtro-unidade" value={filtroUnidade} onChange={(event) => setFiltroUnidade(event.target.value)}>
            <option value="">Todas</option>
            {opcoesUnidade.map((valor) => (
              <option key={valor} value={valor}>{valor}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filtro-cargo">Cargo</label>
          <select id="filtro-cargo" value={filtroCargo} onChange={(event) => setFiltroCargo(event.target.value)}>
            <option value="">Todos</option>
            {opcoesCargo.map((valor) => (
              <option key={valor} value={valor}>{valor}</option>
            ))}
          </select>
        </div>
      </div>

      {envioStatus ? <p className="mb-4 text-sm text-emerald-700">{envioStatus}</p> : null}
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Carregando pendências...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-base font-semibold text-slate-700">Nenhuma pendência encontrada.</p>
          <p className="mt-1 text-sm text-slate-500">Ajuste os filtros ou aguarde a solicitação de novos documentos.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((colaborador) => (
            <div key={colaborador.id || colaborador.nome} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-2 flex flex-col gap-2 border-b border-slate-100 pb-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{colaborador.nome}</p>
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500">
                    <span>{colaborador.unidade}</span>
                    <span>•</span>
                    <span>{colaborador.cargo}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-secondary w-fit"
                  onClick={() => handleCobrarAssinatura(colaborador)}
                >
                  Cobrar assinatura
                </button>
              </div>

              <div className="space-y-2">
                {colaborador.documentos.map((doc) => (
                  <div key={doc.id} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">{doc.titulo}</p>
                      <p className="text-[11px] text-slate-500">{doc.enviadoPor}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-slate-600">
                      {doc.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
