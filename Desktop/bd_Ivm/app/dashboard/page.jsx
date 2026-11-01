'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import ColaboradorDrawer from '@/components/ColaboradorDrawer';
import ColaboradoresTable from '@/components/ColaboradoresTable';
import MetricCard from '@/components/MetricCard';
import { TIPOS_VINCULO } from '@/lib/constants';

const EMPTY_METRICS = { total: 0, ativos: 0, voluntarios: 0, unidades: 0, onboarding_pendente: 0 };

/**
 * Dashboard principal com métricas, busca e ficha lateral.
 */
export default function DashboardPage() {
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [vinculo, setVinculo] = useState('');
  const [unidade, setUnidade] = useState('');
  const [selected, setSelected] = useState(null);
  const [nivel, setNivel] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => setNivel(data.user?.nivel_acesso || ''));
  }, []);

  const loadMetrics = useCallback(() => {
    fetch('/api/dashboard/metrics')
      .then((res) => res.json())
      .then((data) => setMetrics(data))
      .catch(() => setMetrics(EMPTY_METRICS));
  }, []);

  const loadList = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set('q', q);
    if (vinculo) params.set('tipo_vinculo', vinculo);
    if (unidade) params.set('unidade', unidade);
    const response = await fetch(`/api/colaboradores?${params.toString()}`);
    const data = await response.json();
    setItems(data.items || []);
    setTotal(data.total || 0);
  }, [page, q, vinculo, unidade]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    const timer = setTimeout(loadList, 250);
    return () => clearTimeout(timer);
  }, [loadList]);

  const handleOpen = async (id) => {
    const response = await fetch(`/api/colaboradores/${id}`);
    const data = await response.json();
    if (response.ok) setSelected(data.item);
  };

  const handleDelete = async (id) => {
    const response = await fetch(`/api/colaboradores/${id}`, { method: 'DELETE' });
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Não foi possível excluir.');
      return;
    }
    setSelected(null);
    loadList();
    loadMetrics();
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">Colaboradores</h2>
          <p className="text-sm text-slate-500">Busca em tempo real por nome, CPF ou unidade.</p>
        </div>
        <Link href="/colaboradores/novo" className="btn-primary">
          Novo colaborador
        </Link>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Total de colaboradores" value={metrics.total} accent="bg-ivm-orange" />
        <MetricCard label="Ativos" value={metrics.ativos} accent="bg-emerald-500" />
        <MetricCard label="Voluntários" value={metrics.voluntarios} accent="bg-ivm-yellow" />
        <MetricCard label="Unidades de trabalho" value={metrics.unidades} accent="bg-ivm-blue" />
        <MetricCard label="Onboarding pendente" value={metrics.onboarding_pendente} accent="bg-ivm-orange-dark" />
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <input
          placeholder="Buscar por nome, CPF ou unidade"
          value={q}
          onChange={(event) => {
            setPage(1);
            setQ(event.target.value);
          }}
        />
        <select
          value={vinculo}
          onChange={(event) => {
            setPage(1);
            setVinculo(event.target.value);
          }}
        >
          <option value="">Todos os vínculos</option>
          {TIPOS_VINCULO.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <input
          placeholder="Filtrar unidade de trabalho"
          value={unidade}
          onChange={(event) => {
            setPage(1);
            setUnidade(event.target.value);
          }}
        />
      </div>

      <ColaboradoresTable items={items} total={total} page={page} onPage={setPage} onOpen={handleOpen} />

      <ColaboradorDrawer
        colaborador={selected}
        canDelete={nivel === 'MASTER'}
        onClose={() => setSelected(null)}
        onDelete={handleDelete}
      />
    </AppShell>
  );
}
