import { createClient } from '@supabase/supabase-js';

/**
 * Cliente Supabase com service_role — uso exclusivo no servidor.
 */
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const incomplete = !url || !key || url.includes('[') || key.includes('[');

  if (incomplete) {
    throw new Error('Variáveis do Supabase não configuradas.');
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
