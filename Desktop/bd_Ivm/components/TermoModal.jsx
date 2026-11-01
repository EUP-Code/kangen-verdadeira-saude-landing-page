'use client';

/**
 * Modal para leitura do PDF institucional do termo.
 * @param {{ titulo: string, href: string, onClose: () => void }} props
 */
export default function TermoModal({ titulo, href, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-ivm-blue/50" onClick={onClose} aria-label="Fechar termo" />
      <div className="relative z-10 flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-drawer">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-ivm-orange">Documento institucional</p>
            <h3 className="text-lg font-extrabold text-ivm-blue">{titulo}</h3>
          </div>
          <div className="flex gap-2">
            <a href={href} target="_blank" rel="noreferrer" className="btn-secondary">
              Abrir em nova aba
            </a>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Fechar
            </button>
          </div>
        </header>
        <iframe title={titulo} src={href} className="min-h-0 flex-1 bg-slate-50" />
      </div>
    </div>
  );
}
