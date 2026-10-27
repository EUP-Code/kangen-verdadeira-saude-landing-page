import { NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/auth';

/** Retorna o usuário autenticado. */
export async function GET() {
  const session = await getSession();
  if (!session) return jsonError('Não autenticado.', 401);
  return NextResponse.json({ user: session });
}
