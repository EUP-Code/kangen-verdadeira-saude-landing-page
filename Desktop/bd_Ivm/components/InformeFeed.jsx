'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Badge from '@/components/Badge';
import { formatDateTime } from '@/lib/dates';

/**
 * Feed de comunicados com atualização periódica.
 * @param {{ canManage?: boolean, pollMs?: number }} props
 */
export default function InformeFeed({ canManage = false, pollMs = 8000 }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [busca, setBusca] = useState('');
  const [dataFiltro, setDataFiltro] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('todos');

  const load = useCallback(async () => {
    const response = await fetch('/api/informes');
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Não foi possível carregar os informes.');
      return;
    }
    setError('');
    setItems(data.items || []);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, pollMs);
    const handleFocus = () => load();
    window.addEventListener('focus', handleFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [load, pollMs]);

  const filteredItems = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return items.filter((item) => {
      const matchesBusca = !termo
        || [item.titulo, item.conteudo, item.autor_nome].some((valor) => String(valor || '').toLowerCase().includes(termo));
      const matchesData = !dataFiltro || String(item.criado_em || '').slice(0, 10) === dataFiltro;
      const matchesStatus = statusFiltro === 'todos' || (statusFiltro === 'lido' ? item.status_leitura === 'Lido' : item.status_leitura !== 'Lido');

      return matchesBusca && matchesData && matchesStatus;
    });
  }, [items, busca, dataFiltro, statusFiltro]);

  const handleDelete = async (id) => {
    if (!confirm('Remover este informe?')) return;
    const response = await fetch(`/api/informes/${id}`, { method: 'DELETE' });
    if (response.ok) load();
  };

  const handleMarcarLido = async (id) => {
    const response = await fetch(`/api/informes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Lido' }),
    });
    if (response.ok) load();
  };

  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <div className="space-y-4">
      <div className="card grid gap-3 p-4 md:grid-cols-[1.3fr_0.8fr_0.8fr]">
        <div>
          <label htmlFor="busca-informes" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Buscar
          </label>
          <input
            id="busca-informes"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome, título ou conteúdo"
          />
        </div>

        <div>
          <label htmlFor="data-informes" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Data
          </label>
          <input id="data-informes" type="date" value={dataFiltro} onChange={(event) => setDataFiltro(event.target.value)} />
        </div>

        <div>
          <label htmlFor="status-informes" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status
          </label>
          <select id="status-informes" value={statusFiltro} onChange={(event) => setStatusFiltro(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="lido">Lidos</option>
            <option value="nao-lido">Não lidos</option>
          </select>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-base font-semibold text-slate-700">Nenhum informe encontrado.</p>
          <p className="mt-1 text-sm text-slate-500">Ajuste os filtros para localizar o comunicado desejado.</p>
        </div>
      ) : null}

      {filteredItems.map((item) => (
        <article key={item.id} className="card border-l-4 border-ivm-blue bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge>{item.prioridade}</Badge>
                <span className="text-xs font-medium uppercase tracking-[0.08em] text-slate-400">Informe</span>
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">{item.titulo}</h3>
              <p className="mt-2 text-xs text-slate-500">
                {item.autor_nome || 'RH'} · {formatDateTime(item.criado_em)}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.conteudo}</p>
            </div>

            <div className="flex shrink-0 flex-col items-stretch gap-2 md:items-end">
              <span className={`inline-flex items-center justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${item.status_leitura === 'Lido' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                {item.status_leitura === 'Lido' ? 'Lido' : 'Pendente'}
              </span>

              {canManage ? (
                <button type="button" className="text-xs font-bold text-red-600 hover:text-red-700" onClick={() => handleDelete(item.id)}>
                  Remover
                </button>
              ) : (
                <button
                  type="button"
                  className={`text-xs font-bold ${item.status_leitura === 'Lido' ? 'text-emerald-600' : 'text-ivm-blue hover:text-ivm-blue/80'}`}
                  onClick={() => handleMarcarLido(item.id)}
                >
                  {item.status_leitura === 'Lido' ? 'Lido' : 'Marcar como lido'}
                </button>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
