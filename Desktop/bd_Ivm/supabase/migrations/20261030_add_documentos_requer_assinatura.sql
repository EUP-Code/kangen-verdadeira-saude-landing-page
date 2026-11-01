-- Corrige o schema da tabela documentos_colaborador para suportar o campo de assinatura obrigatória
-- e os status de leitura/assinatura usados pelo onboarding e portal do colaborador.

ALTER TABLE public.documentos_colaborador
  ADD COLUMN IF NOT EXISTS tipo_documento text DEFAULT 'Documento';

ALTER TABLE public.documentos_colaborador
  ADD COLUMN IF NOT EXISTS requer_assinatura boolean DEFAULT false;

ALTER TABLE public.documentos_colaborador
  ADD COLUMN IF NOT EXISTS status_leitura text DEFAULT 'Pendente';

ALTER TABLE public.documentos_colaborador
  ADD COLUMN IF NOT EXISTS assinado_em timestamptz;

ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS assinatura_digital_url text;

ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS tipo_assinatura text;

ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS nome_assinatura text;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'colaboradores'
      AND column_name = 'tipo_assinatura'
  ) THEN
    ALTER TABLE public.colaboradores DROP CONSTRAINT IF EXISTS colaboradores_tipo_assinatura_check;
    ALTER TABLE public.colaboradores
      ADD CONSTRAINT colaboradores_tipo_assinatura_check
      CHECK (tipo_assinatura IN ('desenho', 'digitada', 'arquivo'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'documentos_colaborador_tipo_documento_check'
  ) THEN
    ALTER TABLE public.documentos_colaborador
      ADD CONSTRAINT documentos_colaborador_tipo_documento_check
      CHECK (tipo_documento IN ('Documento', 'Atestado', 'Comprovante', 'Outros'));
  END IF;
END $$;

UPDATE public.documentos_colaborador
SET status_leitura = 'Pendente'
WHERE status_leitura IS NULL;

UPDATE public.documentos_colaborador
SET requer_assinatura = false
WHERE requer_assinatura IS NULL;
