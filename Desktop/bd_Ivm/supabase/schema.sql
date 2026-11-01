-- Instituto Viva Melhor (IVM) — Schema de Gestão de RH
-- Execute no SQL Editor do Supabase (idempotente).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. usuarios_rh
-- ---------------------------------------------------------------------------
create table if not exists public.usuarios_rh (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null unique,
  senha_hash text not null,
  nivel_acesso text not null check (nivel_acesso in ('MASTER', 'ADMIN', 'OPERADOR')),
  status boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. colaboradores
-- ---------------------------------------------------------------------------
create table if not exists public.colaboradores (
  id uuid primary key default gen_random_uuid(),

  -- Dados pessoais & identificação
  nome_completo text not null,
  data_nascimento date,
  genero text,
  cpf text unique,
  rg text,
  titulo_eleitor text,
  estado_civil text,
  quantidade_dependentes integer default 0,
  foto_colaborador_url text,

  -- Contato & endereço
  logradouro text,
  numero text,
  bairro text,
  cidade text,
  estado text,
  cep text,
  email_corporativo text,
  email_pessoal text,
  telefone text,
  contato_emergencia_nome text,

  -- Contrato, jornada & alocação
  matricula text,
  tipo_vinculo text check (tipo_vinculo in ('CLT', 'PJ', 'Estagiário', 'Jovem Aprendiz', 'Voluntário')),
  cargo text,
  departamento text,
  unidade_de_trabalho text,
  data_admissao date,
  periodo_experiencia_fim date,
  data_desligamento date,
  motivo_desligamento text,
  carga_horaria_semanal numeric,
  horario_trabalho text,
  ri_pae text,
  data_entrega_uniforme date,

  -- Financeiro & benefícios
  banco text,
  agencia text,
  conta_bancaria text,
  chave_pix text,
  salario_base numeric,
  opcao_vale_transporte boolean default false,
  valor_vale_transporte numeric,
  valor_vale_refeicao numeric,
  ressarcimento_despesas_valor numeric,

  -- Saúde, segurança & ocorrências
  tipo_exame_medico text,
  data_realizacao_exame_medico date,
  status_exame_medico text,
  tipo_ocorrencia text,
  data_ocorrencia date,
  justificativa_ocorrencia text,
  atestado_medico text,

  -- Férias
  inicio_periodo_aquisitivo_ferias date,
  fim_periodo_aquisitivo_ferias date,
  data_inicio_ferias date,
  data_fim_ferias date,
  saldo_dias_ferias integer default 30,

  -- Voluntariado
  termo_adesao_voluntario_assinado boolean default false,
  data_vigencia_termo_voluntario date,
  area_atuacao_voluntario text,
  disponibilidade_horario text,

  -- Segurança, controle & LGPD
  consentimento_lgpd boolean default false,
  data_consentimento_lgpd timestamptz,
  usuario_rh_responsavel uuid references public.usuarios_rh(id),
  nivel_acesso_rh text,

  -- Portal do colaborador + onboarding / conformidade
  senha_hash text,
  assinatura_digital_url text,
  tipo_assinatura text check (tipo_assinatura in ('desenho', 'digitada', 'arquivo')),
  nome_assinatura text,
  aceite_sala_segura boolean not null default false,
  aceite_codigo_conduta boolean not null default false,
  aceite_saude_bem_estar boolean not null default false,
  data_aceite_termos timestamptz,
  ip_aceite text,
  user_agent_aceite text,

  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.colaboradores add column if not exists senha_hash text;
alter table public.colaboradores add column if not exists assinatura_digital_url text;
alter table public.colaboradores add column if not exists tipo_assinatura text;
alter table public.colaboradores drop constraint if exists colaboradores_tipo_assinatura_check;
alter table public.colaboradores
  add constraint colaboradores_tipo_assinatura_check
  check (tipo_assinatura in ('desenho', 'digitada', 'arquivo'));
alter table public.colaboradores add column if not exists nome_assinatura text;
alter table public.colaboradores add column if not exists aceite_sala_segura boolean not null default false;
alter table public.colaboradores add column if not exists aceite_codigo_conduta boolean not null default false;
alter table public.colaboradores add column if not exists aceite_saude_bem_estar boolean not null default false;
alter table public.colaboradores add column if not exists data_aceite_termos timestamptz;
alter table public.colaboradores add column if not exists ip_aceite text;
alter table public.colaboradores add column if not exists user_agent_aceite text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'colaboradores_tipo_assinatura_check'
  ) then
    alter table public.colaboradores
      add constraint colaboradores_tipo_assinatura_check
      check (tipo_assinatura is null or tipo_assinatura in ('desenho', 'digitada'));
  end if;
end $$;

create index if not exists idx_colaboradores_nome on public.colaboradores (nome_completo);
create index if not exists idx_colaboradores_cpf on public.colaboradores (cpf);
create index if not exists idx_colaboradores_unidade on public.colaboradores (unidade_de_trabalho);
create index if not exists idx_colaboradores_vinculo on public.colaboradores (tipo_vinculo);
create unique index if not exists idx_colaboradores_email_corp
  on public.colaboradores (lower(email_corporativo))
  where email_corporativo is not null and email_corporativo <> '';

create or replace function public.set_atualizado_em()
returns trigger as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_colaboradores_atualizado_em on public.colaboradores;
create trigger trg_colaboradores_atualizado_em
before update on public.colaboradores
for each row execute function public.set_atualizado_em();

-- ---------------------------------------------------------------------------
-- 3. informes_rh
-- ---------------------------------------------------------------------------
create table if not exists public.informes_rh (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  conteudo text not null,
  prioridade text not null,
  criado_por uuid references public.usuarios_rh(id),
  criado_em timestamptz not null default now()
);

alter table public.informes_rh drop constraint if exists informes_rh_prioridade_check;
alter table public.informes_rh
  add constraint informes_rh_prioridade_check
  check (prioridade in ('Informativo', 'Importante', 'Obrigatório', 'Obrigatorio'));

create index if not exists idx_informes_rh_criado_em on public.informes_rh (criado_em desc);

create table if not exists public.colaborador_informe_status (
  informe_id uuid not null references public.informes_rh(id) on delete cascade,
  colaborador_id uuid not null references public.colaboradores(id) on delete cascade,
  status text not null default 'Pendente' check (status in ('Pendente', 'Lido')),
  lido_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (informe_id, colaborador_id)
);

alter table public.colaborador_informe_status add column if not exists status text default 'Pendente';
alter table public.colaborador_informe_status add column if not exists lido_em timestamptz;
create index if not exists idx_colaborador_informe_status on public.colaborador_informe_status (colaborador_id, status);
alter table public.colaborador_informe_status enable row level security;

-- ---------------------------------------------------------------------------
-- 4. documentos_colaborador
-- ---------------------------------------------------------------------------
create table if not exists public.documentos_colaborador (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.colaboradores(id) on delete cascade,
  titulo_documento text not null,
  tipo_documento text not null default 'Documento' check (tipo_documento in ('Documento', 'Atestado', 'Comprovante', 'Outros')),
  arquivo_url text,
  requer_assinatura boolean not null default false,
  status_leitura text not null default 'Pendente' check (status_leitura in ('Pendente', 'Lido')),
  assinado_em timestamptz,
  status text not null default 'Enviado' check (status in ('Enviado', 'Em Análise', 'Aprovado', 'Recusado')),
  enviado_por text not null check (enviado_por in ('RH', 'Colaborador')),
  observacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.documentos_colaborador add column if not exists tipo_documento text default 'Documento';
alter table public.documentos_colaborador add column if not exists requer_assinatura boolean default false;
alter table public.documentos_colaborador add column if not exists status_leitura text default 'Pendente';
alter table public.documentos_colaborador add column if not exists assinado_em timestamptz;
alter table public.documentos_colaborador drop constraint if exists documentos_colaborador_tipo_documento_check;
alter table public.documentos_colaborador
  add constraint documentos_colaborador_tipo_documento_check
  check (tipo_documento in ('Documento', 'Atestado', 'Comprovante', 'Outros'));

drop trigger if exists trg_documentos_atualizado_em on public.documentos_colaborador;
create trigger trg_documentos_atualizado_em
before update on public.documentos_colaborador
for each row execute function public.set_atualizado_em();

create index if not exists idx_documentos_colaborador on public.documentos_colaborador (colaborador_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- 5. logs_auditoria (onboarding, aceites, documentos)
-- ---------------------------------------------------------------------------
create table if not exists public.logs_auditoria (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid references public.colaboradores(id) on delete cascade,
  usuario_rh_id uuid references public.usuarios_rh(id) on delete set null,
  acao text not null,
  detalhes jsonb,
  ip text,
  user_agent text,
  criado_em timestamptz not null default now()
);

create index if not exists idx_logs_auditoria_colaborador on public.logs_auditoria (colaborador_id, criado_em desc);

-- APIs usam a service_role (bypass de RLS). Anon fica bloqueado.
alter table public.usuarios_rh enable row level security;
alter table public.colaboradores enable row level security;
alter table public.informes_rh enable row level security;
alter table public.documentos_colaborador enable row level security;
alter table public.logs_auditoria enable row level security;

-- ---------------------------------------------------------------------------
-- Storage (URLs públicas salvas no SQL)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('colaboradores-fotos', 'colaboradores-fotos', true),
  ('atestados-medicos', 'atestados-medicos', true),
  ('assinaturas-digitais', 'assinaturas-digitais', true),
  ('documentos-colaborador', 'documentos-colaborador', true)
on conflict (id) do nothing;

drop policy if exists "publico leitura fotos" on storage.objects;
create policy "publico leitura fotos" on storage.objects
  for select using (
    bucket_id in (
      'colaboradores-fotos',
      'atestados-medicos',
      'assinaturas-digitais',
      'documentos-colaborador'
    )
  );

drop policy if exists "service upload midias" on storage.objects;
create policy "service upload midias" on storage.objects
  for all using (
    bucket_id in (
      'colaboradores-fotos',
      'atestados-medicos',
      'assinaturas-digitais',
      'documentos-colaborador'
    )
  )
  with check (
    bucket_id in (
      'colaboradores-fotos',
      'atestados-medicos',
      'assinaturas-digitais',
      'documentos-colaborador'
    )
  );
