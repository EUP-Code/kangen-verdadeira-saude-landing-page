'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import FileUpload from '@/components/FileUpload';
import {
  EMPTY_COLABORADOR,
  ESTADOS_BR,
  ESTADOS_CIVIS,
  FORM_STEPS,
  GENEROS,
  STATUS_EXAME,
  TIPOS_EXAME,
  TIPOS_OCORRENCIA,
  TIPOS_VINCULO,
} from '@/lib/constants';
import { applyBusinessRules, hydrateColaborador } from '@/lib/colaboradores';

function Input({ label, name, value, onChange, type = 'text', disabled = false, required = false }) {
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} value={value ?? ''} onChange={onChange} disabled={disabled} required={required} />
    </div>
  );
}

function Select({ label, name, value, onChange, options }) {
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <select id={name} name={name} value={value ?? ''} onChange={onChange}>
        <option value="">Selecione</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function Check({ label, name, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium normal-case tracking-normal text-ivm-blue">
      <input type="checkbox" name={name} checked={Boolean(checked)} onChange={onChange} className="h-4 w-4" />
      {label}
    </label>
  );
}

/**
 * Formulário multi-etapas de colaborador.
 * @param {{ initialData?: Record<string, unknown>, mode?: 'create' | 'edit' }} props
 */
export default function ColaboradorForm({ initialData, mode = 'create' }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    ...EMPTY_COLABORADOR,
    ...hydrateColaborador(initialData || {}),
    senha_portal: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const current = FORM_STEPS[step];
  const isLast = step === FORM_STEPS.length - 1;

  const handleChange = (event) => {
    const { name, type, checked, value } = event.target;
    setForm((prev) =>
      applyBusinessRules({
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      }),
    );
  };

  const handleUploaded = (field) => (url) => {
    setForm((prev) => ({ ...prev, [field]: url }));
  };

  const handlePrev = () => setStep((currentStep) => Math.max(0, currentStep - 1));
  const handleNext = () => {
    if (!form.nome_completo) {
      setError('Informe o nome completo antes de avançar.');
      setStep(0);
      return;
    }
    setError('');
    setStep((currentStep) => Math.min(FORM_STEPS.length - 1, currentStep + 1));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isLast) {
      handleNext();
      return;
    }

    setBusy(true);
    setError('');

    const endpoint = mode === 'edit' ? `/api/colaboradores/${initialData.id}` : '/api/colaboradores';
    const method = mode === 'edit' ? 'PUT' : 'POST';
    const response = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await response.json();

    if (!response.ok) {
      setBusy(false);
      setError(data.error || 'Não foi possível salvar.');
      return;
    }

    const colaboradorId = mode === 'edit' ? initialData.id : data.item?.id;
    if (colaboradorId && form.atestado_medico) {
      const docResponse = await fetch('/api/documentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colaborador_id: colaboradorId,
          titulo_documento: 'Atestado médico',
          tipo_documento: 'Atestado',
          arquivo_url: form.atestado_medico,
          observacao: 'Arquivo enviado na ficha cadastral.',
        }),
      });
      const docData = await docResponse.json().catch(() => ({}));
      if (!docResponse.ok) {
        setBusy(false);
        setError(docData.error || 'Colaborador salvo, mas não foi possível registrar o atestado no histórico.');
        return;
      }
    }

    setBusy(false);
    router.push('/dashboard');
    router.refresh();
  };

  const fields = useMemo(() => {
    if (current.id === 'pessoais') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <FileUpload
              label="Foto do colaborador"
              kind="foto"
              value={form.foto_colaborador_url}
              accept="image/*"
              onUploaded={handleUploaded('foto_colaborador_url')}
            />
          </div>
          <div className="md:col-span-2">
            <Input label="Nome completo" name="nome_completo" value={form.nome_completo} onChange={handleChange} required />
          </div>
          <Input label="Data de nascimento" name="data_nascimento" type="date" value={form.data_nascimento} onChange={handleChange} />
          <Select label="Gênero" name="genero" value={form.genero} onChange={handleChange} options={GENEROS} />
          <Input label="CPF" name="cpf" value={form.cpf} onChange={handleChange} />
          <Input label="RG" name="rg" value={form.rg} onChange={handleChange} />
          <Input label="Título de eleitor" name="titulo_eleitor" value={form.titulo_eleitor} onChange={handleChange} />
          <Select label="Estado civil" name="estado_civil" value={form.estado_civil} onChange={handleChange} options={ESTADOS_CIVIS} />
          <Input label="Quantidade de dependentes" name="quantidade_dependentes" type="number" value={form.quantidade_dependentes} onChange={handleChange} />
        </div>
      );
    }

    if (current.id === 'contato') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Logradouro" name="logradouro" value={form.logradouro} onChange={handleChange} />
          <Input label="Número" name="numero" value={form.numero} onChange={handleChange} />
          <Input label="Bairro" name="bairro" value={form.bairro} onChange={handleChange} />
          <Input label="Cidade" name="cidade" value={form.cidade} onChange={handleChange} />
          <Select label="Estado" name="estado" value={form.estado} onChange={handleChange} options={ESTADOS_BR} />
          <Input label="CEP" name="cep" value={form.cep} onChange={handleChange} />
          <Input label="E-mail corporativo" name="email_corporativo" type="email" value={form.email_corporativo} onChange={handleChange} />
          <Input label="E-mail pessoal" name="email_pessoal" type="email" value={form.email_pessoal} onChange={handleChange} />
          <Input
            label={mode === 'edit' ? 'Redefinir senha do portal (opcional)' : 'Senha do portal do colaborador'}
            name="senha_portal"
            type="password"
            value={form.senha_portal}
            onChange={handleChange}
          />
          <Input label="Telefone" name="telefone" value={form.telefone} onChange={handleChange} />
          <Input label="Contato de emergência" name="contato_emergencia_nome" value={form.contato_emergencia_nome} onChange={handleChange} />
        </div>
      );
    }

    if (current.id === 'contrato') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Matrícula" name="matricula" value={form.matricula} onChange={handleChange} />
          <Select label="Tipo de vínculo" name="tipo_vinculo" value={form.tipo_vinculo} onChange={handleChange} options={TIPOS_VINCULO} />
          <Input label="Cargo" name="cargo" value={form.cargo} onChange={handleChange} />
          <Input label="Departamento" name="departamento" value={form.departamento} onChange={handleChange} />
          <Input label="Unidade de trabalho" name="unidade_de_trabalho" value={form.unidade_de_trabalho} onChange={handleChange} />
          <Input label="Data de admissão" name="data_admissao" type="date" value={form.data_admissao} onChange={handleChange} />
          <Input label="Fim do período de experiência" name="periodo_experiencia_fim" type="date" value={form.periodo_experiencia_fim} onChange={handleChange} />
          <Input label="Data de desligamento" name="data_desligamento" type="date" value={form.data_desligamento} onChange={handleChange} />
          <Input label="Motivo do desligamento" name="motivo_desligamento" value={form.motivo_desligamento} onChange={handleChange} />
          <Input label="Carga horária semanal" name="carga_horaria_semanal" type="number" value={form.carga_horaria_semanal} onChange={handleChange} />
          <Input label="Horário de trabalho" name="horario_trabalho" value={form.horario_trabalho} onChange={handleChange} />
          <Input label="RI / PAE" name="ri_pae" value={form.ri_pae} onChange={handleChange} />
          <Input label="Entrega de uniforme" name="data_entrega_uniforme" type="date" value={form.data_entrega_uniforme} onChange={handleChange} />
        </div>
      );
    }

    if (current.id === 'financeiro') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Banco" name="banco" value={form.banco} onChange={handleChange} />
          <Input label="Agência" name="agencia" value={form.agencia} onChange={handleChange} />
          <Input label="Conta bancária" name="conta_bancaria" value={form.conta_bancaria} onChange={handleChange} />
          <Input label="Chave PIX" name="chave_pix" value={form.chave_pix} onChange={handleChange} />
          <Input label="Salário base" name="salario_base" type="number" value={form.salario_base} onChange={handleChange} />
          <div className="flex items-end pb-2">
            <Check label="Optante de vale-transporte" name="opcao_vale_transporte" checked={form.opcao_vale_transporte} onChange={handleChange} />
          </div>
          <Input
            label="Valor do vale-transporte"
            name="valor_vale_transporte"
            type="number"
            value={form.valor_vale_transporte}
            onChange={handleChange}
            disabled={!form.opcao_vale_transporte}
          />
          <Input label="Valor do vale-refeição" name="valor_vale_refeicao" type="number" value={form.valor_vale_refeicao} onChange={handleChange} />
          <Input label="Ressarcimento de despesas" name="ressarcimento_despesas_valor" type="number" value={form.ressarcimento_despesas_valor} onChange={handleChange} />
        </div>
      );
    }

    if (current.id === 'saude') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Select label="Tipo de exame médico" name="tipo_exame_medico" value={form.tipo_exame_medico} onChange={handleChange} options={TIPOS_EXAME} />
          <Input label="Data de realização" name="data_realizacao_exame_medico" type="date" value={form.data_realizacao_exame_medico} onChange={handleChange} />
          <Select label="Status do exame" name="status_exame_medico" value={form.status_exame_medico} onChange={handleChange} options={STATUS_EXAME} />
          <Select label="Tipo de ocorrência" name="tipo_ocorrencia" value={form.tipo_ocorrencia} onChange={handleChange} options={TIPOS_OCORRENCIA} />
          <Input label="Data da ocorrência" name="data_ocorrencia" type="date" value={form.data_ocorrencia} onChange={handleChange} />
          <Input label="Justificativa" name="justificativa_ocorrencia" value={form.justificativa_ocorrencia} onChange={handleChange} />
          <div className="md:col-span-2">
            <FileUpload
              label="Atestado médico"
              kind="atestado"
              value={form.atestado_medico}
              accept="image/*,.pdf"
              onUploaded={handleUploaded('atestado_medico')}
            />
          </div>
        </div>
      );
    }

    if (current.id === 'ferias') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Início do período aquisitivo" name="inicio_periodo_aquisitivo_ferias" type="date" value={form.inicio_periodo_aquisitivo_ferias} onChange={handleChange} />
          <Input label="Fim do período aquisitivo (automático)" name="fim_periodo_aquisitivo_ferias" type="date" value={form.fim_periodo_aquisitivo_ferias} onChange={handleChange} disabled />
          <Input label="Saldo de dias" name="saldo_dias_ferias" type="number" value={form.saldo_dias_ferias} onChange={handleChange} />
          <Input label="Início das férias" name="data_inicio_ferias" type="date" value={form.data_inicio_ferias} onChange={handleChange} />
          <Input label="Fim das férias (automático)" name="data_fim_ferias" type="date" value={form.data_fim_ferias} onChange={handleChange} disabled />
        </div>
      );
    }

    if (current.id === 'voluntariado') {
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex items-end pb-2">
            <Check label="Termo de adesão assinado" name="termo_adesao_voluntario_assinado" checked={form.termo_adesao_voluntario_assinado} onChange={handleChange} />
          </div>
          <Input label="Vigência do termo" name="data_vigencia_termo_voluntario" type="date" value={form.data_vigencia_termo_voluntario} onChange={handleChange} />
          <Input label="Área de atuação (opcional)" name="area_atuacao_voluntario" value={form.area_atuacao_voluntario} onChange={handleChange} />
          <Input label="Disponibilidade de horário" name="disponibilidade_horario" value={form.disponibilidade_horario} onChange={handleChange} />
        </div>
      );
    }

    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex items-end pb-2">
          <Check label="Consentimento LGPD" name="consentimento_lgpd" checked={form.consentimento_lgpd} onChange={handleChange} />
        </div>
        <p className="text-sm text-slate-500">
          O responsável e o nível de acesso serão gravados automaticamente com a sessão do RH.
        </p>
      </div>
    );
  }, [current.id, form]);

  return (
    <form onSubmit={handleSubmit} className="card">
      <div className="mb-6 flex flex-wrap gap-2">
        {FORM_STEPS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStep(index)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              index === step ? 'bg-ivm-orange text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {index + 1}. {item.label}
          </button>
        ))}
      </div>

      <h2 className="mb-4 text-lg font-bold">{current.label}</h2>
      {fields}
      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

      <div className="mt-6 flex justify-between">
        <button type="button" onClick={handlePrev} className="btn-secondary" disabled={step === 0}>
          Voltar
        </button>
        {isLast ? (
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Salvando…' : mode === 'edit' ? 'Salvar alterações' : 'Cadastrar colaborador'}
          </button>
        ) : (
          <button type="button" onClick={handleNext} className="btn-primary">
            Continuar
          </button>
        )}
      </div>
    </form>
  );
}
