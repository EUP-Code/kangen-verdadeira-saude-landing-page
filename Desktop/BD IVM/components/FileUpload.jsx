'use client';

import { useState } from 'react';

/**
 * Upload de mídia para o Supabase Storage via API autenticada.
 * @param {{
 *  label: string,
 *  kind: 'foto' | 'atestado',
 *  value?: string,
 *  accept?: string,
 *  onUploaded: (url: string) => void
 * }} props
 */
export default function FileUpload({ label, kind, value, accept, onUploaded }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setBusy(true);
    setError('');
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);

    const response = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(data.error || 'Falha no upload.');
      return;
    }
    onUploaded(data.url);
  };

  return (
    <div>
      <label>{label}</label>
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        {kind === 'foto' && value ? (
          <img src={value} alt="Prévia" className="mb-3 h-24 w-24 rounded-xl object-cover" />
        ) : null}
        {kind === 'atestado' && value ? (
          <a href={value} target="_blank" rel="noreferrer" className="mb-3 block text-sm text-ivm-orange">
            Arquivo enviado
          </a>
        ) : null}
        <input type="file" accept={accept} onChange={handleChange} disabled={busy} />
        {busy ? <p className="mt-2 text-xs text-slate-500">Enviando…</p> : null}
        {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      </div>
    </div>
  );
}
