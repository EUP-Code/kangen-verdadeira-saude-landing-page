'use client';

import { useCallback, useEffect, useState } from 'react';
import Badge from '@/components/Badge';
import { formatDateTime } from '@/lib/dates';

/**
 * Feed de comunicados com atualização periódica.
 * @param {{ canManage?: boolean, pollMs?: number }} props
 */
export default function InformeFeed({ canManage = false, pollMs = 8000 }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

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

  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500">Nenhum informe publicado.</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <article key={item.id} className="card">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Badge>{item.prioridade}</Badge>
            <p className="text-xs text-slate-500">
              {item.autor_nome || 'RH'} · {formatDateTime(item.criado_em)}
            </p>
          </div>
          <h3 className="text-lg font-extrabold text-ivm-blue">{item.titulo}</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{item.conteudo}</p>
          {canManage ? (
            <button type="button" className="mt-3 text-xs font-bold text-red-600" onClick={() => handleDelete(item.id)}>
              Remover
            </button>
          ) : (
            <button
              type="button"
              className={`mt-3 text-xs font-bold ${item.status_leitura === 'Lido' ? 'text-emerald-600' : 'text-ivm-blue'}`}
              onClick={() => handleMarcarLido(item.id)}
            >
              {item.status_leitura === 'Lido' ? 'Lido' : 'Marcar como lido'}
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
