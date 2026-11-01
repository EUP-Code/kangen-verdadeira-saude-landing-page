/* eslint-disable no-console */
const path = require('path');
const bcrypt = require('bcryptjs');
const { createClient } = require('@supabase/supabase-js');

require('dotenv').config({ path: path.resolve(process.cwd(), '.env.local') });
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const MASTER = {
  nome: 'Administrador IVM',
  email: 'master@ivm.org.br',
  senha: 'IVM@Master2026!',
  nivel_acesso: 'MASTER',
};

const COLABORADOR_DEMO = {
  nome_completo: 'Colaborador Demonstração IVM',
  email_corporativo: 'colaborador@ivm.org.br',
  senha: 'IVM@Colab2026!',
  cargo: 'Assistente',
  departamento: 'Operações',
  unidade_de_trabalho: 'Sede',
  tipo_vinculo: 'CLT',
};

function getClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local',
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Cria a conta MASTER padrão caso ela ainda não exista.
 */
async function seedMaster(supabase) {
  const { data: existing, error: lookupError } = await supabase
    .from('usuarios_rh')
    .select('id, email')
    .eq('email', MASTER.email)
    .maybeSingle();

  if (lookupError) throw lookupError;

  if (existing) {
    console.log(`Conta MASTER já existe: ${existing.email}`);
    return;
  }

  const senha_hash = await bcrypt.hash(MASTER.senha, 10);
  const { error: insertError } = await supabase.from('usuarios_rh').insert({
    nome: MASTER.nome,
    email: MASTER.email,
    senha_hash,
    nivel_acesso: MASTER.nivel_acesso,
    status: true,
  });

  if (insertError) throw insertError;
  console.log(`Conta MASTER criada: ${MASTER.email}`);
}

/**
 * Cria colaborador de demonstração com portal habilitado e onboarding pendente.
 */
async function seedColaborador(supabase) {
  const { data: existing, error: lookupError } = await supabase
    .from('colaboradores')
    .select('id, email_corporativo')
    .eq('email_corporativo', COLABORADOR_DEMO.email_corporativo)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (existing) {
    console.log(`Colaborador demo já existe: ${existing.email_corporativo}`);
    return;
  }

  const senha_hash = await bcrypt.hash(COLABORADOR_DEMO.senha, 10);
  const { error: insertError } = await supabase.from('colaboradores').insert({
    nome_completo: COLABORADOR_DEMO.nome_completo,
    email_corporativo: COLABORADOR_DEMO.email_corporativo,
    cargo: COLABORADOR_DEMO.cargo,
    departamento: COLABORADOR_DEMO.departamento,
    unidade_de_trabalho: COLABORADOR_DEMO.unidade_de_trabalho,
    tipo_vinculo: COLABORADOR_DEMO.tipo_vinculo,
    senha_hash,
    aceite_sala_segura: false,
    aceite_codigo_conduta: false,
    aceite_saude_bem_estar: false,
  });

  if (insertError) throw insertError;
  console.log(`Colaborador demo criado: ${COLABORADOR_DEMO.email_corporativo}`);
}

async function seed() {
  const supabase = getClient();
  await seedMaster(supabase);
  await seedColaborador(supabase);
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Falha no seed:', error.message);
    process.exit(1);
  });
