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

/**
 * Cria a conta MASTER padrão caso ela ainda não exista.
 */
async function seedMaster() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local',
    );
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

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

seedMaster()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Falha no seed:', error.message);
    process.exit(1);
  });
