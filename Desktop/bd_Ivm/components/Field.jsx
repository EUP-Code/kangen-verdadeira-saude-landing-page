/**
 * Par rótulo/valor da ficha.
 * @param {{ label: string, value?: unknown }} props
 */
export default function Field({ label, value }) {
  const text = value === true ? 'Sim' : value === false ? 'Não' : value || '—';
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 break-words text-sm font-medium text-ivm-blue">{String(text)}</p>
    </div>
  );
}
