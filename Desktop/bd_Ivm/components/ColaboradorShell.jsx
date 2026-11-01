'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import BrandLogo from '@/components/BrandLogo';

const NAV = [
  { href: '/portal', label: 'Informes' },
  { href: '/portal/documentos', label: 'Documentos' },
];

/**
 * Casca autenticada do portal do colaborador.
 * @param {{ children: import('react').ReactNode, title?: string }} props
 */
export default function ColaboradorShell({ children, title = 'Portal do colaborador' }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (data.user?.tipo === 'COLABORADOR' && !data.user.onboarding_completo) {
          router.replace('/onboarding');
          return;
        }
        setUser(data.user);
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  return (
    <div className="min-h-screen bg-ivm-gray">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <BrandLogo size="sm" />
          <nav className="flex gap-1">
            {NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                    active ? 'bg-ivm-orange text-white' : 'text-slate-600 hover:bg-orange-50'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="hidden items-center gap-3 sm:flex">
            <div className="text-right">
              <p className="text-sm font-semibold">{user?.nome || 'Carregando…'}</p>
              <p className="text-[11px] uppercase tracking-wide text-ivm-orange">Colaborador</p>
            </div>
            <button type="button" onClick={handleLogout} className="btn-ghost text-red-600">
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-ivm-orange">Instituto Viva Melhor</p>
        <h1 className="mb-6 text-2xl font-extrabold text-ivm-blue">{title}</h1>
        {children}
      </main>
    </div>
  );
}
