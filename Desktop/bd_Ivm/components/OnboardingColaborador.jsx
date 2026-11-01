'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import BrandLogo from '@/components/BrandLogo';
import SignaturePad from '@/components/SignaturePad';
import TermoModal from '@/components/TermoModal';
import { TERMOS_ONBOARDING } from '@/lib/onboarding';

/**
 * Fluxo obrigatório de primeiro acesso: leitura de termos + assinatura eletrônica.
 * @param {{ colaborador: Record<string, unknown> }} props
 */
export default function OnboardingColaborador({ colaborador }) {
  const router = useRouter();
  const [aceites, setAceites] = useState({
    aceite_sala_segura: Boolean(colaborador.aceite_sala_segura),
    aceite_codigo_conduta: Boolean(colaborador.aceite_codigo_conduta),
    aceite_saude_bem_estar: Boolean(colaborador.aceite_saude_bem_estar),
  });
  const [termoAberto, setTermoAberto] = useState(null);
  const [assinatura, setAssinatura] = useState({ dataUrl: null, tipo: 'desenho', nome: colaborador.nome_completo || '', empty: true });
  const [concordancia, setConcordancia] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const todosAceites = TERMOS_ONBOARDING.every((termo) => aceites[termo.id]);
  const podeEnviar = todosAceites && !assinatura.empty && concordancia && assinatura.nome.trim();

  const handleToggleAceite = (id) => (event) => {
    setAceites((prev) => ({ ...prev, [id]: event.target.checked }));
  };

  const handleSignatureChange = (payload) => {
    setAssinatura(payload);
  };

  const handleOpenTermo = (termo) => (event) => {
    event.preventDefault();
    setTermoAberto(termo);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!podeEnviar) {
      setError('Conclua os aceites, a assinatura e a declaração jurídica.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const blob = await dataUrlToBlob(assinatura.dataUrl);
      const form = new FormData();
      form.append('file', blob, 'assinatura.png');
      form.append('kind', 'assinatura');

      const uploadResponse = await fetch('/api/upload', { method: 'POST', body: form });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) {
        setError(uploadData.error || 'Falha ao enviar a assinatura.');
        return;
      }

      const response = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aceite_sala_segura: true,
          aceite_codigo_conduta: true,
          aceite_saude_bem_estar: true,
          assinatura_digital_url: uploadData.url,
          tipo_assinatura: assinatura.tipo === 'arquivo' ? 'desenho' : assinatura.tipo,
          nome_assinatura: assinatura.nome.trim() || colaborador.nome_completo,
          concordancia_juridica: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Não foi possível concluir o onboarding.');
        return;
      }
      router.replace('/portal');
      router.refresh();
    } catch {
      setError('Falha de conexão ao gravar o onboarding.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  const nome = useMemo(() => colaborador.nome_completo || 'Colaborador', [colaborador.nome_completo]);

  return (
    <main className="min-h-screen bg-ivm-gray">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <BrandLogo size="sm" />
          <button type="button" className="btn-ghost text-red-600" onClick={handleLogout}>
            Sair
          </button>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <section className="overflow-hidden rounded-3xl bg-ivm-blue p-6 text-white shadow-card">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ivm-yellow">Primeiro acesso obrigatório</p>
          <h1 className="mt-2 text-3xl font-extrabold">Olá, {nome.split(' ')[0]}</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/80">
            Antes de entrar no portal, leia os termos institucionais, registre os aceites e assine eletronicamente.
            O sistema permanece bloqueado até a conclusão deste passo.
          </p>
        </section>

        <section className="card space-y-4">
          <h2 className="text-lg font-extrabold">Leitura e aceite dos termos</h2>
          {TERMOS_ONBOARDING.map((termo) => (
            <div key={termo.id} className="rounded-2xl border border-slate-100 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <label className="flex items-start gap-3 text-sm font-medium normal-case tracking-normal text-ivm-blue">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-ivm-orange"
                    checked={Boolean(aceites[termo.id])}
                    onChange={handleToggleAceite(termo.id)}
                    required
                  />
                  <span>
                    <span className="block font-extrabold">{termo.titulo}</span>
                    <span className="block text-slate-500">{termo.descricao}</span>
                  </span>
                </label>
                <button type="button" className="btn-secondary" onClick={handleOpenTermo(termo)}>
                  Saiba mais
                </button>
              </div>
            </div>
          ))}
        </section>

        <section className="card space-y-4">
          <h2 className="text-lg font-extrabold">Assinatura eletrônica</h2>
          <p className="text-sm text-slate-500">
            Desenhe sua assinatura ou digite o nome completo. A imagem será enviada ao armazenamento seguro do Instituto
            e vinculada à sua ficha, com carimbo de data e hora.
          </p>
          <SignaturePad nomeSugerido={String(colaborador.nome_completo || '')} onSignatureChange={handleSignatureChange} />
          {assinatura.tipo === 'desenho' ? (
            <div>
              <label htmlFor="confirmar_nome">Confirme o nome completo do signatário</label>
              <input
                id="confirmar_nome"
                value={assinatura.nome}
                onChange={(event) => setAssinatura((prev) => ({ ...prev, nome: event.target.value }))}
                required
              />
            </div>
          ) : null}
          <label className="flex items-start gap-3 text-sm font-medium normal-case tracking-normal text-ivm-blue">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-ivm-orange"
              checked={concordancia}
              onChange={(event) => setConcordancia(event.target.checked)}
              required
            />
            Declaro que a assinatura acima é de minha autoria, que li os termos e que este aceite eletrônico tem validade
            jurídica para os fins de onboarding e conformidade do Instituto Viva Melhor.
          </label>
        </section>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <button type="submit" className="btn-primary w-full py-3" disabled={busy || !podeEnviar}>
          {busy ? 'Gravando assinatura…' : 'Concluir onboarding e entrar no portal'}
        </button>
      </form>

      {termoAberto ? (
        <TermoModal titulo={termoAberto.titulo} href={termoAberto.href} onClose={() => setTermoAberto(null)} />
      ) : null}
    </main>
  );
}

/**
 * @param {string} dataUrl
 * @returns {Promise<Blob>}
 */
function dataUrlToBlob(dataUrl) {
  return fetch(dataUrl).then((response) => response.blob());
}
