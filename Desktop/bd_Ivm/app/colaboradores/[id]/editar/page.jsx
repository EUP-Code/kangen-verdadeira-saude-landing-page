'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import ColaboradorForm from '@/components/ColaboradorForm';

export default function EditarColaboradorPage() {
  const params = useParams();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/colaboradores/${params.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.item) setItem(data.item);
        else setError(data.error || 'Não encontrado.');
      });
  }, [params.id]);

  return (
    <AppShell>
      <h2 className="mb-1 text-2xl font-extrabold">Editar colaborador</h2>
      <p className="mb-6 text-sm text-slate-500">Atualize os dados cadastrais sem sair do fluxo corporativo.</p>
      {error ? <p className="text-red-600">{error}</p> : null}
      {item ? <ColaboradorForm mode="edit" initialData={item} /> : <p>Carregando ficha…</p>}
    </AppShell>
  );
}
