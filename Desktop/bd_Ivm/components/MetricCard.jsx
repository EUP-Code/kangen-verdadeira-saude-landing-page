/**
 * Card de métrica do dashboard.
 * @param {{ label: string, value: number | string, accent?: string }} props
 */
export default function MetricCard({ label, value, accent = 'bg-ivm-orange' }) {
  return (
    <article className="card relative overflow-hidden">
      <span className={`absolute left-0 top-0 h-full w-1.5 ${accent}`} />
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-extrabold text-ivm-blue">{value}</p>
    </article>
  );
}
