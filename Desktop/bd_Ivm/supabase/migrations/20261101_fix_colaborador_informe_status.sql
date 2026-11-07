-- Corrige e prepara o schema para a criação de informes direcionados por colaborador.
-- Essa tabela é usada para registrar o status de leitura de cada informe do RH.

CREATE TABLE IF NOT EXISTS public.informes_rh (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  conteudo text not null,
  prioridade text not null,
  criado_por uuid references public.usuarios_rh(id),
  criado_em timestamptz not null default now()
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'informes_rh' AND column_name = 'prioridade'
  ) THEN
    ALTER TABLE public.informes_rh DROP CONSTRAINT IF EXISTS informes_rh_prioridade_check;
  END IF;
END $$;

ALTER TABLE public.informes_rh
  ADD CONSTRAINT informes_rh_prioridade_check
  CHECK (prioridade IN ('Informativo', 'Importante', 'Obrigatório', 'Obrigatorio'));

CREATE INDEX IF NOT EXISTS idx_informes_rh_criado_em
  ON public.informes_rh (criado_em desc);

CREATE TABLE IF NOT EXISTS public.colaborador_informe_status (
  informe_id uuid not null references public.informes_rh(id) on delete cascade,
  colaborador_id uuid not null references public.colaboradores(id) on delete cascade,
  status text not null default 'Pendente' check (status in ('Pendente', 'Lido')),
  lido_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (informe_id, colaborador_id)
);

ALTER TABLE public.colaborador_informe_status
  ADD COLUMN IF NOT EXISTS status text default 'Pendente';

ALTER TABLE public.colaborador_informe_status
  ADD COLUMN IF NOT EXISTS lido_em timestamptz;

CREATE INDEX IF NOT EXISTS idx_colaborador_informe_status
  ON public.colaborador_informe_status (colaborador_id, status);

ALTER TABLE public.colaborador_informe_status ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_colaborador_informe_status_atualizado_em'
  ) THEN
    CREATE TRIGGER trg_colaborador_informe_status_atualizado_em
    BEFORE UPDATE ON public.colaborador_informe_status
    FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();
  END IF;
END $$;
