'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import InformeFeed from '@/components/InformeFeed';
import { PRIORIDADES_INFORME } from '@/lib/constants';

/**
 * Publicação e gestão de informes do RH.
 */
export default function InformesPage() {
  const [form, setForm] = useState({ titulo: '', conteudo: '', prioridade: 'Informativo' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const response = await fetch('/api/informes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error || 'Não foi possível publicar.');
      return;
    }
    setForm({ titulo: '', conteudo: '', prioridade: 'Informativo' });
    setNonce((value) => value + 1);
  };

  return (
    <AppShell>
      <h2 className="text-2xl font-extrabold">Informes do RH</h2>
      <p className="mb-6 text-sm text-slate-500">Comunicados visíveis em tempo real no portal do colaborador.</p>

      <form onSubmit={handleSubmit} className="card mb-6 grid gap-4">
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <label htmlFor="titulo">Título</label>
            <input id="titulo" name="titulo" value={form.titulo} onChange={handleChange} required />
          </div>
          <div>
            <label htmlFor="prioridade">Prioridade</label>
            <select id="prioridade" name="prioridade" value={form.prioridade} onChange={handleChange}>
              {PRIORIDADES_INFORME.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="conteudo">Conteúdo</label>
          <textarea id="conteudo" name="conteudo" rows={4} value={form.conteudo} onChange={handleChange} required />
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button type="submit" className="btn-primary w-fit" disabled={busy}>
          {busy ? 'Publicando…' : 'Publicar informe'}
        </button>
      </form>

      <InformeFeed key={nonce} canManage />
    </AppShell>
  );
}
