'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import BrandLogo from '@/components/BrandLogo';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: '▣' },
  { href: '/colaboradores/novo', label: 'Novo colaborador', icon: '+' },
  { href: '/informes', label: 'Informes', icon: '✦' },
  { href: '/documentos', label: 'Documentos', icon: '▤' },
  { href: '/documentos/pendencias', label: 'Pendências de assinatura', icon: '✓' },
  { href: '/usuarios', label: 'Contas do RH', icon: '⚙', masterOnly: true },
];

/**
 * Casca autenticada com menu lateral corporativo.
 * @param {{ children: import('react').ReactNode }} props
 */
export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setUser(data.user))
      .catch(() => router.replace('/login'));
  }, [router]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  const items = NAV.filter((item) => !item.masterOnly || user?.nivel_acesso === 'MASTER');

  return (
    <div className="min-h-screen bg-ivm-gray">
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 bg-slate-900/50 md:hidden" onClick={() => setMobileMenuOpen(false)} />
      ) : null}

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:hidden ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
          <BrandLogo size="sm" />
          <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-xl text-slate-500">
            ×
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {items.map((item) => {
            const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                  active
                    ? 'bg-ivm-orange text-white shadow-sm'
                    : 'text-slate-600 hover:bg-orange-50 hover:text-ivm-orange'
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-4">
          <p className="truncate text-sm font-semibold">{user?.nome || 'Carregando…'}</p>
          <p className="text-xs text-slate-500">{user?.nivel_acesso}</p>
          <button type="button" onClick={handleLogout} className="btn-ghost mt-2 w-full justify-start px-0 text-red-600">
            Sair
          </button>
        </div>
      </aside>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="border-b border-slate-100 px-5 py-5">
          <BrandLogo size="sm" />
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {items.map((item) => {
            const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                  active
                    ? 'bg-ivm-orange text-white shadow-sm'
                    : 'text-slate-600 hover:bg-orange-50 hover:text-ivm-orange'
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-4">
          <p className="truncate text-sm font-semibold">{user?.nome || 'Carregando…'}</p>
          <p className="text-xs text-slate-500">{user?.nivel_acesso}</p>
          <button type="button" onClick={handleLogout} className="btn-ghost mt-2 w-full justify-start px-0 text-red-600">
            Sair
          </button>
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="rounded-lg border border-slate-200 p-2 text-lg text-slate-700" aria-label="Abrir menu">
              ☰
            </button>
            <BrandLogo size="sm" showText={false} />
          </div>
          <div className="hidden md:block">
            <p className="text-xs font-semibold uppercase tracking-widest text-ivm-orange">Gestão de pessoas</p>
            <h1 className="text-lg font-bold text-ivm-blue">Painel de RH</h1>
          </div>
          <span className="rounded-full bg-ivm-yellow/30 px-3 py-1 text-xs font-bold text-ivm-blue">
            {user?.nivel_acesso || '…'}
          </span>
        </header>
        <main className="px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
