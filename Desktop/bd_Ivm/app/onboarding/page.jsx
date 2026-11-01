'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import OnboardingColaborador from '@/components/OnboardingColaborador';

/**
 * Gate de primeiro acesso do colaborador.
 */
export default function OnboardingPage() {
  const router = useRouter();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/onboarding')
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) {
          setError(data.error || 'Não autenticado.');
          router.replace('/login');
          return;
        }
        if (data.onboarding_completo) {
          router.replace('/portal');
          return;
        }
        setItem(data.item);
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  if (error) return <p className="p-8 text-red-600">{error}</p>;
  if (!item) return <p className="p-8 text-slate-500">Carregando onboarding…</p>;
  return <OnboardingColaborador colaborador={item} />;
}
