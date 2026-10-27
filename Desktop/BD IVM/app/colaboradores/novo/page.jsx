import AppShell from '@/components/AppShell';
import ColaboradorForm from '@/components/ColaboradorForm';

export default function NovoColaboradorPage() {
  return (
    <AppShell>
      <h2 className="mb-1 text-2xl font-extrabold">Novo colaborador</h2>
      <p className="mb-6 text-sm text-slate-500">Cadastro em etapas, alinhado às categorias da ficha de RH.</p>
      <ColaboradorForm mode="create" />
    </AppShell>
  );
}
