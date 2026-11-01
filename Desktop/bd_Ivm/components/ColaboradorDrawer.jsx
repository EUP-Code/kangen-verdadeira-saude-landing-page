'use client';

import Link from 'next/link';
import Accordion from '@/components/Accordion';
import Badge from '@/components/Badge';
import Field from '@/components/Field';
import { formatDate, formatDateTime, formatMoney } from '@/lib/dates';
import { isAtivo } from '@/lib/colaboradores';
import { isOnboardingCompleto } from '@/lib/onboarding';

/**
 * Painel lateral com a ficha completa do colaborador.
 * @param {{
 *  colaborador: Record<string, unknown> | null,
 *  canDelete: boolean,
 *  onClose: () => void,
 *  onDelete: (id: string) => void
 * }} props
 */
export default function ColaboradorDrawer({ colaborador, canDelete, onClose, onDelete }) {
  if (!colaborador) return null;

  const ativo = isAtivo(colaborador);
  const onboardingOk = isOnboardingCompleto(colaborador);

  const handleExportPdf = () => {
    window.open(`/api/colaboradores/${colaborador.id}/pdf`, '_blank', 'noopener,noreferrer');
  };

  const handleDelete = () => {
    if (confirm('Excluir permanentemente este colaborador?')) {
      onDelete(colaborador.id);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" className="absolute inset-0 bg-ivm-blue/40" onClick={onClose} aria-label="Fechar" />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-drawer">
        <header className="bg-gradient-to-r from-ivm-blue to-ivm-blue-dark px-6 pb-6 pt-5 text-white">
          <div className="mb-4 flex justify-end">
            <button type="button" onClick={onClose} className="rounded-lg px-2 text-lg text-white/80 hover:bg-white/10">
              ×
            </button>
          </div>
          <div className="flex items-center gap-4">
            {colaborador.foto_colaborador_url ? (
              <img
                src={colaborador.foto_colaborador_url}
                alt={colaborador.nome_completo}
                className="h-20 w-20 rounded-2xl object-cover ring-4 ring-ivm-yellow/80"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-ivm-orange text-2xl font-bold ring-4 ring-ivm-yellow/80">
                {String(colaborador.nome_completo || '?').charAt(0)}
              </div>
            )}
            <div>
              <h2 className="text-xl font-extrabold">{colaborador.nome_completo}</h2>
              <p className="text-sm text-white/80">
                {colaborador.cargo || 'Cargo não informado'} · {colaborador.departamento || '—'}
              </p>
              <p className="text-xs text-ivm-yellow">{colaborador.unidade_de_trabalho || 'Unidade não informada'}</p>
              <div className="mt-2 flex gap-2">
                {colaborador.tipo_vinculo ? <Badge>{colaborador.tipo_vinculo}</Badge> : null}
                <Badge>{ativo ? 'Ativo' : 'Inativo'}</Badge>
                <Badge>{onboardingOk ? 'Concluído' : 'Pendente'}</Badge>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          <Accordion title="Dados pessoais" defaultOpen>
            <div className="grid grid-cols-2 gap-3">
              <Field label="CPF" value={colaborador.cpf} />
              <Field label="RG" value={colaborador.rg} />
              <Field label="Nascimento" value={formatDate(colaborador.data_nascimento)} />
              <Field label="Gênero" value={colaborador.genero} />
              <Field label="Estado civil" value={colaborador.estado_civil} />
              <Field label="Dependentes" value={colaborador.quantidade_dependentes} />
              <Field label="Título de eleitor" value={colaborador.titulo_eleitor} />
            </div>
          </Accordion>

          <Accordion title="Contato e endereço">
            <div className="grid grid-cols-2 gap-3">
              <Field label="E-mail corporativo" value={colaborador.email_corporativo} />
              <Field label="E-mail pessoal" value={colaborador.email_pessoal} />
              <Field label="Telefone" value={colaborador.telefone} />
              <Field label="Emergência" value={colaborador.contato_emergencia_nome} />
              <Field label="Logradouro" value={colaborador.logradouro} />
              <Field label="Número" value={colaborador.numero} />
              <Field label="Bairro" value={colaborador.bairro} />
              <Field label="Cidade" value={colaborador.cidade} />
              <Field label="UF" value={colaborador.estado} />
              <Field label="CEP" value={colaborador.cep} />
            </div>
          </Accordion>

          <Accordion title="Contrato e jornada">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Matrícula" value={colaborador.matricula} />
              <Field label="Admissão" value={formatDate(colaborador.data_admissao)} />
              <Field label="Fim da experiência" value={formatDate(colaborador.periodo_experiencia_fim)} />
              <Field label="Carga horária" value={colaborador.carga_horaria_semanal} />
              <Field label="Horário" value={colaborador.horario_trabalho} />
              <Field label="RI/PAE" value={colaborador.ri_pae} />
              <Field label="Uniforme" value={formatDate(colaborador.data_entrega_uniforme)} />
              <Field label="Desligamento" value={formatDate(colaborador.data_desligamento)} />
              <Field label="Motivo" value={colaborador.motivo_desligamento} />
            </div>
          </Accordion>

          <Accordion title="Financeiro e benefícios">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Banco" value={colaborador.banco} />
              <Field label="Agência" value={colaborador.agencia} />
              <Field label="Conta" value={colaborador.conta_bancaria} />
              <Field label="PIX" value={colaborador.chave_pix} />
              <Field label="Salário base" value={formatMoney(colaborador.salario_base)} />
              <Field label="Vale-transporte" value={colaborador.opcao_vale_transporte} />
              <Field label="Valor VT" value={formatMoney(colaborador.valor_vale_transporte)} />
              <Field label="Vale-refeição" value={formatMoney(colaborador.valor_vale_refeicao)} />
              <Field label="Ressarcimento" value={formatMoney(colaborador.ressarcimento_despesas_valor)} />
            </div>
          </Accordion>

          <Accordion title="Saúde e ocorrências">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Exame" value={colaborador.tipo_exame_medico} />
              <Field label="Data do exame" value={formatDate(colaborador.data_realizacao_exame_medico)} />
              <Field label="Status do exame" value={colaborador.status_exame_medico} />
              <Field label="Ocorrência" value={colaborador.tipo_ocorrencia} />
              <Field label="Data" value={formatDate(colaborador.data_ocorrencia)} />
              <Field label="Justificativa" value={colaborador.justificativa_ocorrencia} />
            </div>
            {colaborador.atestado_medico ? (
              <a href={colaborador.atestado_medico} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ivm-orange">
                Abrir atestado médico
              </a>
            ) : null}
          </Accordion>

          <Accordion title="Férias">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Início aquisitivo" value={formatDate(colaborador.inicio_periodo_aquisitivo_ferias)} />
              <Field label="Fim aquisitivo" value={formatDate(colaborador.fim_periodo_aquisitivo_ferias)} />
              <Field label="Início das férias" value={formatDate(colaborador.data_inicio_ferias)} />
              <Field label="Fim das férias" value={formatDate(colaborador.data_fim_ferias)} />
              <Field label="Saldo (dias)" value={colaborador.saldo_dias_ferias} />
            </div>
          </Accordion>

          <Accordion title="Voluntariado">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Termo assinado" value={colaborador.termo_adesao_voluntario_assinado} />
              <Field label="Vigência do termo" value={formatDate(colaborador.data_vigencia_termo_voluntario)} />
              <Field label="Área de atuação" value={colaborador.area_atuacao_voluntario} />
              <Field label="Disponibilidade" value={colaborador.disponibilidade_horario} />
            </div>
          </Accordion>

          <Accordion title="LGPD e controle">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Consentimento" value={colaborador.consentimento_lgpd} />
              <Field label="Data do consentimento" value={formatDate(colaborador.data_consentimento_lgpd)} />
              <Field label="Nível do responsável" value={colaborador.nivel_acesso_rh} />
            </div>
          </Accordion>

          <Accordion title="Onboarding e assinatura eletrônica" defaultOpen>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Sala Segura" value={colaborador.aceite_sala_segura} />
              <Field label="Código de Conduta" value={colaborador.aceite_codigo_conduta} />
              <Field label="Saúde e Bem-Estar" value={colaborador.aceite_saude_bem_estar} />
              <Field label="Data/hora do aceite" value={formatDateTime(colaborador.data_aceite_termos)} />
              <Field label="Tipo de assinatura" value={colaborador.tipo_assinatura} />
              <Field label="Nome na assinatura" value={colaborador.nome_assinatura} />
            </div>
            {colaborador.assinatura_digital_url ? (
              <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Assinatura eletrônica</p>
                <img
                  src={colaborador.assinatura_digital_url}
                  alt="Assinatura eletrônica"
                  className="h-24 w-full rounded-lg bg-white object-contain"
                />
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Onboarding ainda não concluído.</p>
            )}
          </Accordion>
        </div>

        <footer className="flex gap-2 border-t border-slate-100 p-4">
          <button type="button" onClick={handleExportPdf} className="btn-secondary">
            Exportar PDF
          </button>
          <Link href={`/colaboradores/${colaborador.id}/editar`} className="btn-primary flex-1">
            Editar ficha
          </Link>
          {canDelete ? (
            <button type="button" onClick={handleDelete} className="btn-secondary text-red-600">
              Excluir
            </button>
          ) : null}
        </footer>
      </aside>
    </div>
  );
}
