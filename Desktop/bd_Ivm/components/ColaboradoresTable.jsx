'use client';

import Badge from '@/components/Badge';
import { isAtivo } from '@/lib/colaboradores';
import { formatDate } from '@/lib/dates';
import { isOnboardingCompleto } from '@/lib/onboarding';
import { PAGE_SIZE } from '@/lib/constants';

/**
 * Tabela corporativa de colaboradores.
 * @param {{
 *  items: Array<Record<string, unknown>>,
 *  total: number,
 *  page: number,
 *  onPage: (page: number) => void,
 *  onOpen: (id: string) => void
 * }} props
 */
export default function ColaboradoresTable({ items, total, page, onPage, onOpen }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handlePrev = () => onPage(Math.max(1, page - 1));
  const handleNext = () => onPage(Math.min(pages, page + 1));

  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-ivm-blue text-white">
            <tr>
              <th className="px-4 py-3 font-semibold">Colaborador</th>
              <th className="px-4 py-3 font-semibold">CPF</th>
              <th className="px-4 py-3 font-semibold">Unidade</th>
              <th className="px-4 py-3 font-semibold">Vínculo</th>
              <th className="px-4 py-3 font-semibold">Admissão</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Onboarding</th>
              <th className="px-4 py-3 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  Nenhum colaborador encontrado.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => onOpen(item.id)}
                  className="cursor-pointer border-t border-slate-100 hover:bg-orange-50/50"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {item.foto_colaborador_url ? (
                        <img src={item.foto_colaborador_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ivm-blue text-xs font-bold text-white">
                          {String(item.nome_completo || '?').charAt(0)}
                        </span>
                      )}
                      <div>
                        <p className="font-semibold">{item.nome_completo}</p>
                        <p className="text-xs text-slate-500">{item.cargo || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{item.cpf || '—'}</td>
                  <td className="px-4 py-3">{item.unidade_de_trabalho || '—'}</td>
                  <td className="px-4 py-3">{item.tipo_vinculo ? <Badge>{item.tipo_vinculo}</Badge> : '—'}</td>
                  <td className="px-4 py-3">{formatDate(item.data_admissao)}</td>
                  <td className="px-4 py-3">
                    <Badge>{isAtivo(item) ? 'Ativo' : 'Inativo'}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge>{isOnboardingCompleto(item) ? 'Concluído' : 'Pendente'}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      className="text-xs font-bold text-ivm-orange"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpen(item.id);
                      }}
                    >
                      Ver ficha
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
        <p className="text-slate-500">{total} registro(s)</p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary py-1.5" onClick={handlePrev} disabled={page <= 1}>
            Anterior
          </button>
          <span className="px-2 py-1.5 font-semibold">
            {page}/{pages}
          </span>
          <button type="button" className="btn-secondary py-1.5" onClick={handleNext} disabled={page >= pages}>
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}
