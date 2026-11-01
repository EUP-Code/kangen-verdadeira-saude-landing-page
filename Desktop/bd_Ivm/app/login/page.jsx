'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BrandLogo from '@/components/BrandLogo';

/**
 * Tela pública de autenticação do RH e do portal do colaborador.
 */
export default function LoginPage() {
  const router = useRouter();
  const [perfil, setPerfil] = useState('RH');
  const [email, setEmail] = useState('master@ivm.org.br');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handlePerfil = (next) => {
    setPerfil(next);
    setError('');
    setEmail(next === 'RH' ? 'master@ivm.org.br' : 'colaborador@ivm.org.br');
    setSenha('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha, perfil }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Não foi possível entrar.');
        return;
      }
      router.replace(data.redirectTo || (perfil === 'COLABORADOR' ? '/portal' : '/dashboard'));
    } catch {
      setError('Falha de conexão. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-ivm-blue lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-ivm-orange/30" />
        <div className="absolute bottom-20 left-10 h-40 w-40 rounded-full bg-ivm-yellow/20" />
        <BrandLogo size="md" inverted />
        <div className="relative z-10 max-w-md text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-ivm-yellow">Gestão de pessoas</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight">
            Cuidar de quem faz o Instituto Viva Melhor acontecer.
          </h1>
          <p className="mt-4 text-white/80">
            Painel corporativo de RH, onboarding com assinatura eletrônica, informes e gestão documental.
          </p>
        </div>
        <p className="relative z-10 text-xs text-white/50">© {new Date().getFullYear()} Instituto Viva Melhor</p>
      </section>

      <section className="flex items-center justify-center bg-ivm-gray px-6 py-12">
        <form onSubmit={handleSubmit} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-card">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo />
          </div>
          <h2 className="text-2xl font-extrabold text-ivm-blue">Acesso ao sistema</h2>
          <p className="mt-1 text-sm text-slate-500">Entre com sua conta institucional.</p>

          <div className="mt-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              className={`rounded-xl px-3 py-2 text-sm font-bold ${perfil === 'RH' ? 'bg-white text-ivm-orange shadow-sm' : 'text-slate-500'}`}
              onClick={() => handlePerfil('RH')}
            >
              RH
            </button>
            <button
              type="button"
              className={`rounded-xl px-3 py-2 text-sm font-bold ${perfil === 'COLABORADOR' ? 'bg-white text-ivm-orange shadow-sm' : 'text-slate-500'}`}
              onClick={() => handlePerfil('COLABORADOR')}
            >
              Colaborador
            </button>
          </div>

          <div className="mt-6">
            <label htmlFor="email">E-mail</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="mt-4">
            <label htmlFor="senha">Senha</label>
            <input
              id="senha"
              type="password"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              required
            />
          </div>

          {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

          <button type="submit" className="btn-primary mt-6 w-full" disabled={busy}>
            {busy ? 'Entrando…' : perfil === 'RH' ? 'Entrar no painel' : 'Entrar no portal'}
          </button>
        </form>
      </section>
    </main>
  );
}
