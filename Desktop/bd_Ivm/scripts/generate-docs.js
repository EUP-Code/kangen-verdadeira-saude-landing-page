/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');

const OUT_DIR = path.resolve(process.cwd(), 'public', 'docs');

const DOCS = [
  {
    file: 'sala-segura.pdf',
    title: 'Política de Sala Segura',
    body: [
      'O Instituto Viva Melhor (IVM) adota a Política de Sala Segura para proteger crianças, adolescentes e pessoas em situação de vulnerabilidade em todas as atividades, sedes e ações de campo.',
      'Todo colaborador, voluntário e prestador deve zelar por ambientes seguros, comunicar imediatamente qualquer indício de violência, abuso ou negligência e seguir os canais oficiais de denúncia.',
      'É vedado o contato isolado inadequado, o compartilhamento de dados sensíveis de atendidos e qualquer conduta que exponha a dignidade das pessoas acompanhadas pelo Instituto.',
      'O aceite deste termo no onboarding registra ciência formal e compromisso contínuo com a política.',
    ],
  },
  {
    file: 'codigo-conduta.pdf',
    title: 'Código de Conduta',
    body: [
      'O Código de Conduta do Instituto Viva Melhor estabelece os princípios de ética, respeito, transparência, responsabilidade e não discriminação no ambiente de trabalho e no relacionamento com a comunidade.',
      'Espera-se pontualidade, uso adequado de recursos institucionais, sigilo de informações, vestimenta adequada à atividade e tratamento cordial com equipes, parceiros e público atendido.',
      'Conflitos de interesse, assédio, discriminação, fraude e uso indevido da marca IVM são passíveis de apuração e medidas disciplinares.',
      'Ao assinar eletronicamente, o colaborador declara ter lido e concordado com estas diretrizes.',
    ],
  },
  {
    file: 'saude-bem-estar.pdf',
    title: 'Saúde e Bem-Estar',
    body: [
      'A diretriz de Saúde e Bem-Estar orienta o cuidado com a saúde ocupacional, exames admissionais e periódicos, uso de EPIs quando aplicável e a comunicação de acidentes, atestados e restrições médicas.',
      'O Instituto incentiva pausas conscientes, respeito aos limites de jornada e o acolhimento de situações de saúde mental, com encaminhamento responsável quando necessário.',
      'O colaborador se compromete a informar condições de saúde relevantes para a segurança da equipe e das pessoas atendidas, sem prejuízo da privacidade e da LGPD.',
      'Este aceite integra o dossiê de conformidade do colaborador, com carimbo de data e hora.',
    ],
  },
];

function buildPdf(title, paragraphs) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(21, 44, 61);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setFillColor(242, 100, 34);
  doc.rect(0, 32, pageWidth, 2.5, 'F');
  doc.setFillColor(244, 180, 26);
  doc.rect(0, 34.5, pageWidth, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Instituto Viva Melhor', 16, 14);
  doc.setFontSize(16);
  doc.text(title, 16, 24);

  doc.setTextColor(21, 44, 61);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  let y = 48;
  paragraphs.forEach((paragraph) => {
    const lines = doc.splitTextToSize(paragraph, pageWidth - 32);
    doc.text(lines, 16, y);
    y += lines.length * 6 + 8;
  });

  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text('Documento institucional para onboarding e conformidade. IVM RH.', 16, 285);
  return Buffer.from(doc.output('arraybuffer'));
}

fs.mkdirSync(OUT_DIR, { recursive: true });
DOCS.forEach((item) => {
  const filePath = path.join(OUT_DIR, item.file);
  fs.writeFileSync(filePath, buildPdf(item.title, item.body));
  console.log(`Gerado ${filePath}`);
});
