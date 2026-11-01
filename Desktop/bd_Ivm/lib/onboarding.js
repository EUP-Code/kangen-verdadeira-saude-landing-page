/**
 * Onboarding está completo quando os três aceites e a assinatura eletrônica já foram registrados.
 * Pendências de documentos e informes são tratadas separadamente e não devem reabrir o onboarding.
 * @param {{
 *  aceite_sala_segura?: boolean,
 *  aceite_codigo_conduta?: boolean,
 *  aceite_saude_bem_estar?: boolean,
 *  assinatura_digital_url?: string | null,
 *  data_aceite_termos?: string | null
 * } | null} colaborador
 * @param {{ documentos_pendentes?: boolean, informes_pendentes?: boolean } | undefined} pendencias
 */
export function isOnboardingCompleto(colaborador, pendencias = {}) {
  if (!colaborador) return false;

  void pendencias;

  return Boolean(
    colaborador.aceite_sala_segura
      && colaborador.aceite_codigo_conduta
      && colaborador.aceite_saude_bem_estar
      && colaborador.assinatura_digital_url
      && colaborador.data_aceite_termos,
  );
}

export async function getPendenciasColaborador(supabase, colaboradorId) {
  if (!supabase || !colaboradorId) {
    return { documentos_pendentes: false, informes_pendentes: false };
  }

  try {
    const [documentosRes, informesRes] = await Promise.all([
      supabase
        .from('documentos_colaborador')
        .select('id, status_leitura')
        .eq('colaborador_id', colaboradorId),
      supabase
        .from('colaborador_informe_status')
        .select('status')
        .eq('colaborador_id', colaboradorId),
    ]);

    const documentosPendentes = (documentosRes.data || []).some((documento) => {
      return documento.status_leitura !== 'Lido';
    });

    const informesPendentes = (informesRes.data || []).some((item) => item.status !== 'Lido');

    return {
      documentos_pendentes: documentosPendentes,
      informes_pendentes: informesPendentes,
    };
  } catch {
    return { documentos_pendentes: false, informes_pendentes: false };
  }
}

export const TERMOS_ONBOARDING = [
  {
    id: 'aceite_sala_segura',
    titulo: 'Sala Segura',
    descricao: 'Política de proteção de crianças, adolescentes e pessoas em situação de vulnerabilidade.',
    href: '/docs/sala-segura.pdf',
  },
  {
    id: 'aceite_codigo_conduta',
    titulo: 'Código de Conduta',
    descricao: 'Princípios éticos, convivência e responsabilidades no Instituto Viva Melhor.',
    href: '/docs/codigo-conduta.pdf',
  },
  {
    id: 'aceite_saude_bem_estar',
    titulo: 'Saúde e Bem-Estar',
    descricao: 'Diretrizes de saúde ocupacional, bem-estar e cuidado com o colaborador.',
    href: '/docs/saude-bem-estar.pdf',
  },
];
