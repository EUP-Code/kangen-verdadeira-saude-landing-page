'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import Badge from '@/components/Badge';
import { NIVEIS_ACESSO } from '@/lib/constants';
import { formatDate } from '@/lib/dates';

const EMPTY_FORM = { nome: '', email: '', senha: '', nivel_acesso: 'OPERADOR' };

/**
 * Gestão de contas do RH — exclusivo MASTER.
 */
export default function UsuariosPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  const load = async () => {
    const response = await fetch('/api/usuarios');
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Sem permissão.');
      return;
    }
    setItems(data.items || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const response = await fetch('/api/usuarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Não foi possível criar.');
      return;
    }
    setForm(EMPTY_FORM);
    load();
  };

  const handleToggle = async (user) => {
    await fetch(`/api/usuarios/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: !user.status }),
    });
    load();
  };

  return (
    <AppShell>
      <h2 className="mb-1 text-2xl font-extrabold">Contas do RH</h2>
      <p className="mb-6 text-sm text-slate-500">Somente o perfil MASTER gerencia acessos.</p>

      <form onSubmit={handleSubmit} className="card mb-6 grid gap-4 md:grid-cols-2">
        <input name="nome" placeholder="Nome" value={form.nome} onChange={handleChange} required />
        <input name="email" type="email" placeholder="E-mail" value={form.email} onChange={handleChange} required />
        <input name="senha" type="password" placeholder="Senha inicial" value={form.senha} onChange={handleChange} required />
        <select name="nivel_acesso" value={form.nivel_acesso} onChange={handleChange}>
          {NIVEIS_ACESSO.map((nivel) => (
            <option key={nivel} value={nivel}>
              {nivel}
            </option>
          ))}
        </select>
        {error ? <p className="text-sm text-red-600 md:col-span-2">{error}</p> : null}
        <div className="md:col-span-2">
          <button type="submit" className="btn-primary">
            Criar conta
          </button>
        </div>
      </form>

      <div className="card overflow-hidden p-0">
        <table className="min-w-full text-sm">
          <thead className="bg-ivm-blue text-white">
            <tr>
              <th className="px-4 py-3 text-left">Nome</th>
              <th className="px-4 py-3 text-left">E-mail</th>
              <th className="px-4 py-3 text-left">Nível</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Criado em</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.map((user) => (
              <tr key={user.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold">{user.nome}</td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3">
                  <Badge>{user.nivel_acesso}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge>{user.status ? 'Ativo' : 'Inativo'}</Badge>
                </td>
                <td className="px-4 py-3">{formatDate(user.criado_em)}</td>
                <td className="px-4 py-3">
                  <button type="button" className="text-xs font-bold text-ivm-orange" onClick={() => handleToggle(user)}>
                    {user.status ? 'Desativar' : 'Ativar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
