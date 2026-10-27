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
