'use client';

import ColaboradorShell from '@/components/ColaboradorShell';
import InformeFeed from '@/components/InformeFeed';

/**
 * Painel do colaborador — feed de informes do RH.
 */
export default function PortalPage() {
  return (
    <ColaboradorShell title="Informes e comunicados">
      <p className="mb-4 text-sm text-slate-500">
        Comunicados publicados pelo RH. Esta lista é atualizada automaticamente.
      </p>
      <InformeFeed />
    </ColaboradorShell>
  );
}
