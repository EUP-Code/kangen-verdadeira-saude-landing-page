import { FILLABLE_FIELDS } from '@/lib/constants';
import { addDays, addYears } from '@/lib/dates';

const NUMERIC_FIELDS = [
  'quantidade_dependentes',
  'carga_horaria_semanal',
  'salario_base',
  'valor_vale_transporte',
  'valor_vale_refeicao',
  'ressarcimento_despesas_valor',
  'saldo_dias_ferias',
];

const BOOLEAN_FIELDS = [
  'opcao_vale_transporte',
  'termo_adesao_voluntario_assinado',
  'consentimento_lgpd',
];

const DATE_FIELDS = [
  'data_nascimento',
  'data_admissao',
  'periodo_experiencia_fim',
  'data_desligamento',
  'data_entrega_uniforme',
  'data_realizacao_exame_medico',
  'data_ocorrencia',
  'inicio_periodo_aquisitivo_ferias',
  'fim_periodo_aquisitivo_ferias',
  'data_inicio_ferias',
  'data_fim_ferias',
  'data_vigencia_termo_voluntario',
  'data_consentimento_lgpd',
];

const EMPTY_AS_NULL = new Set([
  'data_nascimento',
  'data_admissao',
  'periodo_experiencia_fim',
  'data_desligamento',
  'data_entrega_uniforme',
  'data_realizacao_exame_medico',
  'data_ocorrencia',
  'inicio_periodo_aquisitivo_ferias',
  'fim_periodo_aquisitivo_ferias',
  'data_inicio_ferias',
  'data_fim_ferias',
  'data_vigencia_termo_voluntario',
  'data_consentimento_lgpd',
  'usuario_rh_responsavel',
  'cpf',
]);

/**
 * Aplica regras automáticas de férias e vale-transporte.
 * @param {Record<string, unknown>} data
 */
export function applyBusinessRules(data) {
  const next = { ...data };

  if (next.inicio_periodo_aquisitivo_ferias) {
    next.fim_periodo_aquisitivo_ferias = addYears(
      String(next.inicio_periodo_aquisitivo_ferias),
      1,
    );
  }

  if (next.data_inicio_ferias) {
    const days = Number(next.saldo_dias_ferias || 30);
    next.data_fim_ferias = addDays(String(next.data_inicio_ferias), Math.max(days - 1, 0));
  }

  if (!next.opcao_vale_transporte) {
    next.valor_vale_transporte = null;
  }

  if (next.consentimento_lgpd && !next.data_consentimento_lgpd) {
    next.data_consentimento_lgpd = new Date().toISOString();
  }

  return next;
}

/**
 * Normaliza payload do formulário para insert/update no Postgres.
 * @param {Record<string, unknown>} body
 */
export function normalizeColaboradorPayload(body) {
  const payload = {};

  FILLABLE_FIELDS.forEach((field) => {
    if (!(field in body)) return;
    payload[field] = body[field];
  });

  const withRules = applyBusinessRules(payload);

  NUMERIC_FIELDS.forEach((field) => {
    if (!(field in withRules)) return;
    const value = withRules[field];
    withRules[field] = value === '' || value === null || value === undefined
      ? null
      : Number(value);
  });

  BOOLEAN_FIELDS.forEach((field) => {
    if (!(field in withRules)) return;
    withRules[field] = Boolean(withRules[field]);
  });

  EMPTY_AS_NULL.forEach((field) => {
    if (!(field in withRules)) return;
    if (withRules[field] === '') withRules[field] = null;
  });

  return withRules;
}

/**
 * Colaborador está ativo quando não há data de desligamento.
 * @param {{ data_desligamento?: string | null }} colaborador
 */
export function isAtivo(colaborador) {
  return !colaborador?.data_desligamento;
}

/**
 * Remove o hash de senha da visão da API.
 * @param {Record<string, unknown>} data
 */
export function toPublicColaborador(data) {
  if (!data) return data;
  const next = { ...data };
  delete next.senha_hash;
  return next;
}

/**
 * Hidrata o formulário com datas no formato YYYY-MM-DD.
 * @param {Record<string, unknown>} data
 */
export function hydrateColaborador(data) {
  const next = { ...data };
  DATE_FIELDS.forEach((field) => {
    if (!next[field]) {
      next[field] = '';
      return;
    }
    next[field] = String(next[field]).slice(0, 10);
  });
  return next;
}
