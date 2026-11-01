export const APP_NAME = 'Instituto Viva Melhor';
export const APP_SHORT = 'IVM RH';
export const AUTH_COOKIE = 'ivm_token';
export const TOKEN_MAX_AGE = 60 * 60 * 8;

export const NIVEIS_ACESSO = ['MASTER', 'ADMIN', 'OPERADOR'];

export const PERFIL_RH = 'RH';
export const PERFIL_COLABORADOR = 'COLABORADOR';

export const PRIORIDADES_INFORME = ['Informativo', 'Importante', 'Obrigatório'];

export const STATUS_DOCUMENTO = ['Enviado', 'Em Análise', 'Aprovado', 'Recusado'];

export const ENVIADO_POR = ['RH', 'Colaborador'];

export const TIPOS_VINCULO = ['CLT', 'PJ', 'Estagiário', 'Jovem Aprendiz', 'Voluntário'];

export const GENEROS = ['Feminino', 'Masculino', 'Não binário', 'Prefiro não informar'];

export const ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'];

export const STATUS_EXAME = ['Apto', 'Apto com restrições', 'Inapto', 'Pendente'];

export const TIPOS_EXAME = ['Admissional', 'Periódico', 'Demissional', 'Retorno ao trabalho', 'Mudança de função'];

export const TIPOS_OCORRENCIA = ['Atestado', 'Falta', 'Atraso', 'Advertência', 'Suspensão', 'Acidente de trabalho', 'Outro'];

export const ESTADOS_BR = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export const CAMPOS_FINANCEIROS = [
  'banco',
  'agencia',
  'conta_bancaria',
  'chave_pix',
  'salario_base',
  'valor_vale_transporte',
  'valor_vale_refeicao',
  'ressarcimento_despesas_valor',
];

export const PAGE_SIZE = 10;

export const BUCKET_FOTOS = 'colaboradores-fotos';
export const BUCKET_ATESTADOS = 'atestados-medicos';
export const BUCKET_ASSINATURAS = 'assinaturas-digitais';
export const BUCKET_DOCUMENTOS = 'documentos-colaborador';

export const FORM_STEPS = [
  { id: 'pessoais', label: 'Dados pessoais' },
  { id: 'contato', label: 'Contato' },
  { id: 'contrato', label: 'Contrato' },
  { id: 'financeiro', label: 'Financeiro' },
  { id: 'saude', label: 'Saúde' },
  { id: 'ferias', label: 'Férias' },
  { id: 'voluntariado', label: 'Voluntariado' },
  { id: 'lgpd', label: 'LGPD' },
];

export const EMPTY_COLABORADOR = {
  nome_completo: '',
  data_nascimento: '',
  genero: '',
  cpf: '',
  rg: '',
  titulo_eleitor: '',
  estado_civil: '',
  quantidade_dependentes: 0,
  foto_colaborador_url: '',
  logradouro: '',
  numero: '',
  bairro: '',
  cidade: '',
  estado: '',
  cep: '',
  email_corporativo: '',
  email_pessoal: '',
  telefone: '',
  contato_emergencia_nome: '',
  matricula: '',
  tipo_vinculo: 'CLT',
  cargo: '',
  departamento: '',
  unidade_de_trabalho: '',
  data_admissao: '',
  periodo_experiencia_fim: '',
  data_desligamento: '',
  motivo_desligamento: '',
  carga_horaria_semanal: 40,
  horario_trabalho: '',
  ri_pae: '',
  data_entrega_uniforme: '',
  banco: '',
  agencia: '',
  conta_bancaria: '',
  chave_pix: '',
  salario_base: '',
  opcao_vale_transporte: false,
  valor_vale_transporte: '',
  valor_vale_refeicao: '',
  ressarcimento_despesas_valor: '',
  tipo_exame_medico: '',
  data_realizacao_exame_medico: '',
  status_exame_medico: '',
  tipo_ocorrencia: '',
  data_ocorrencia: '',
  justificativa_ocorrencia: '',
  atestado_medico: '',
  inicio_periodo_aquisitivo_ferias: '',
  fim_periodo_aquisitivo_ferias: '',
  data_inicio_ferias: '',
  data_fim_ferias: '',
  saldo_dias_ferias: 30,
  termo_adesao_voluntario_assinado: false,
  data_vigencia_termo_voluntario: '',
  area_atuacao_voluntario: '',
  disponibilidade_horario: '',
  consentimento_lgpd: false,
  data_consentimento_lgpd: '',
  usuario_rh_responsavel: '',
  nivel_acesso_rh: '',
};

export const FILLABLE_FIELDS = Object.keys(EMPTY_COLABORADOR);
