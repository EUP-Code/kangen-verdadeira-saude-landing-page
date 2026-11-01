const STYLES = {
  CLT: 'bg-blue-50 text-ivm-blue',
  PJ: 'bg-amber-50 text-amber-800',
  Estagiário: 'bg-sky-50 text-sky-800',
  'Jovem Aprendiz': 'bg-indigo-50 text-indigo-800',
  Voluntário: 'bg-orange-50 text-ivm-orange',
  Ativo: 'bg-emerald-50 text-emerald-700',
  Inativo: 'bg-slate-100 text-slate-500',
  MASTER: 'bg-ivm-blue text-white',
  ADMIN: 'bg-ivm-orange/10 text-ivm-orange',
  OPERADOR: 'bg-ivm-yellow/20 text-ivm-blue',
  Informativo: 'bg-slate-100 text-slate-600',
  Importante: 'bg-ivm-yellow/30 text-ivm-blue',
  'Obrigatório': 'bg-ivm-orange/15 text-ivm-orange',
  Enviado: 'bg-sky-50 text-sky-800',
  'Em Análise': 'bg-amber-50 text-amber-800',
  Aprovado: 'bg-emerald-50 text-emerald-700',
  Recusado: 'bg-red-50 text-red-700',
  Pendente: 'bg-ivm-yellow/30 text-ivm-blue',
  Concluído: 'bg-emerald-50 text-emerald-700',
};

/**
 * @param {{ children: string }} props
 */
export default function Badge({ children }) {
  const style = STYLES[children] || 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}>
      {children}
    </span>
  );
}
