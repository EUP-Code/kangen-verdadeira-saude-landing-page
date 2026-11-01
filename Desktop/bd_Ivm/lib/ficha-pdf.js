import { jsPDF } from 'jspdf';
import { formatDate, formatDateTime, formatMoney } from '@/lib/dates';
import { isOnboardingCompleto } from '@/lib/onboarding';

const ORANGE = [242, 100, 34];
const NAVY = [21, 44, 61];
const GOLD = [244, 180, 26];

/**
 * @param {string} url
 */
async function fetchImageAsDataUrl(url) {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    const mime = response.headers.get('content-type') || 'image/png';
    return `data:${mime};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

/**
 * Gera o PDF da ficha completa do colaborador (pronto para impressão).
 * @param {Record<string, unknown>} colaborador
 * @returns {Promise<Buffer>}
 */
export async function buildColaboradorPdf(colaborador) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 16;

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(...ORANGE);
  doc.rect(0, 28, pageWidth, 2, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 30, pageWidth, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('Instituto Viva Melhor', 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Ficha cadastral do colaborador', 14, 19);
  doc.setFontSize(8);
  doc.text(`Emitido em ${formatDateTime(new Date().toISOString())}`, pageWidth - 14, 19, { align: 'right' });

  y = 40;
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(String(colaborador.nome_completo || 'Colaborador'), 14, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `${colaborador.cargo || 'Cargo não informado'}  ·  ${colaborador.departamento || '—'}  ·  ${colaborador.unidade_de_trabalho || '—'}`,
    14,
    y,
  );

  y += 10;
  y = section(doc, 'Dados pessoais', y);
  y = grid(doc, y, [
    ['CPF', colaborador.cpf],
    ['RG', colaborador.rg],
    ['Nascimento', formatDate(colaborador.data_nascimento)],
    ['Gênero', colaborador.genero],
    ['Estado civil', colaborador.estado_civil],
    ['Dependentes', colaborador.quantidade_dependentes],
  ]);

  y = section(doc, 'Contato e endereço', y);
  y = grid(doc, y, [
    ['E-mail corporativo', colaborador.email_corporativo],
    ['E-mail pessoal', colaborador.email_pessoal],
    ['Telefone', colaborador.telefone],
    ['Emergência', colaborador.contato_emergencia_nome],
    ['Endereço', [colaborador.logradouro, colaborador.numero, colaborador.bairro].filter(Boolean).join(', ')],
    ['Cidade/UF', `${colaborador.cidade || '—'} / ${colaborador.estado || '—'}`],
    ['CEP', colaborador.cep],
  ]);

  y = section(doc, 'Contrato e jornada', y);
  y = grid(doc, y, [
    ['Matrícula', colaborador.matricula],
    ['Vínculo', colaborador.tipo_vinculo],
    ['Admissão', formatDate(colaborador.data_admissao)],
    ['Carga horária', colaborador.carga_horaria_semanal],
    ['Horário', colaborador.horario_trabalho],
    ['Desligamento', formatDate(colaborador.data_desligamento)],
  ]);

  y = section(doc, 'Financeiro e benefícios', y);
  y = grid(doc, y, [
    ['Banco', colaborador.banco],
    ['Agência', colaborador.agencia],
    ['Conta', colaborador.conta_bancaria],
    ['PIX', colaborador.chave_pix],
    ['Salário base', formatMoney(colaborador.salario_base)],
    ['Vale-refeição', formatMoney(colaborador.valor_vale_refeicao)],
  ]);

  y = ensureSpace(doc, y, 55);
  y = section(doc, 'Onboarding e assinatura eletrônica', y);
  const completo = isOnboardingCompleto(colaborador);
  y = grid(doc, y, [
    ['Sala Segura', colaborador.aceite_sala_segura ? 'Aceito' : 'Pendente'],
    ['Código de Conduta', colaborador.aceite_codigo_conduta ? 'Aceito' : 'Pendente'],
    ['Saúde e Bem-Estar', colaborador.aceite_saude_bem_estar ? 'Aceito' : 'Pendente'],
    ['Status do onboarding', completo ? 'Concluído' : 'Pendente'],
    ['Data/hora do aceite', formatDateTime(colaborador.data_aceite_termos)],
    ['Tipo de assinatura', colaborador.tipo_assinatura || '—'],
    ['Nome na assinatura', colaborador.nome_assinatura],
    ['IP do aceite', colaborador.ip_aceite],
  ]);

  const signature = await fetchImageAsDataUrl(String(colaborador.assinatura_digital_url || ''));
  y = ensureSpace(doc, y, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text('Assinatura eletrônica capturada no onboarding', 14, y);
  y += 3;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.rect(14, y, 90, 32);
  if (signature) {
    try {
      doc.addImage(signature, 'PNG', 16, y + 2, 86, 28);
    } catch {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('Assinatura registrada (imagem indisponível nesta emissão).', 18, y + 16);
    }
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text('Sem assinatura eletrônica registrada.', 18, y + 16);
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `IVM RH  ·  Documento interno  ·  Página ${page} de ${pageCount}`,
      pageWidth / 2,
      290,
      { align: 'center' },
    );
  }

  return Buffer.from(doc.output('arraybuffer'));
}

function section(doc, title, y) {
  const nextY = ensureSpace(doc, y, 16);
  doc.setFillColor(...ORANGE);
  doc.rect(14, nextY, 3, 5, 'F');
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title, 20, nextY + 4);
  return nextY + 9;
}

function grid(doc, y, pairs) {
  let cursor = y;
  doc.setFontSize(8);
  pairs.forEach((pair, index) => {
    if (index % 2 === 0) {
      cursor = ensureSpace(doc, cursor, 10);
    }
    const col = index % 2;
    const x = col === 0 ? 14 : 110;
    const rowY = col === 0 ? cursor : cursor;
    doc.setTextColor(110);
    doc.setFont('helvetica', 'bold');
    doc.text(String(pair[0]).toUpperCase(), x, rowY);
    doc.setTextColor(...NAVY);
    doc.setFont('helvetica', 'normal');
    const value = pair[1] === null || pair[1] === undefined || pair[1] === '' ? '—' : String(pair[1]);
    doc.text(value.slice(0, 55), x, rowY + 4);
    if (col === 1) cursor += 10;
    if (col === 0 && index === pairs.length - 1) cursor += 10;
  });
  return cursor + 2;
}

function ensureSpace(doc, y, needed) {
  if (y + needed < 280) return y;
  doc.addPage();
  return 18;
}
