'use client';

import { useState } from 'react';

/**
 * Seção sanfonada da ficha do colaborador.
 * @param {{ title: string, defaultOpen?: boolean, children: import('react').ReactNode }} props
 */
export default function Accordion({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-100">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-ivm-blue"
      >
        {title}
        <span className="text-ivm-orange">{open ? '−' : '+'}</span>
      </button>
      {open ? <div className="space-y-3 bg-white px-4 py-4">{children}</div> : null}
    </section>
  );
}
