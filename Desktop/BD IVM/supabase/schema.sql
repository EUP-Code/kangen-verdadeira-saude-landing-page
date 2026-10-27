-- Instituto Viva Melhor (IVM) — Schema de Gestão de RH
-- Execute no SQL Editor do Supabase.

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

  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_colaboradores_nome on public.colaboradores (nome_completo);
create index if not exists idx_colaboradores_cpf on public.colaboradores (cpf);
create index if not exists idx_colaboradores_unidade on public.colaboradores (unidade_de_trabalho);
create index if not exists idx_colaboradores_vinculo on public.colaboradores (tipo_vinculo);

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

-- APIs usam a service_role (bypass de RLS). Anon fica bloqueado.
alter table public.usuarios_rh enable row level security;
alter table public.colaboradores enable row level security;

-- ---------------------------------------------------------------------------
-- Storage (URLs públicas salvas no SQL)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('colaboradores-fotos', 'colaboradores-fotos', true),
  ('atestados-medicos', 'atestados-medicos', true)
on conflict (id) do nothing;

drop policy if exists "publico leitura fotos" on storage.objects;
create policy "publico leitura fotos" on storage.objects
  for select using (bucket_id in ('colaboradores-fotos', 'atestados-medicos'));

drop policy if exists "service upload midias" on storage.objects;
create policy "service upload midias" on storage.objects
  for all using (bucket_id in ('colaboradores-fotos', 'atestados-medicos'))
  with check (bucket_id in ('colaboradores-fotos', 'atestados-medicos'));
