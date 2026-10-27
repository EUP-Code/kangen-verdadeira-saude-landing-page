import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
});

export const metadata = {
  title: 'IVM RH | Instituto Viva Melhor',
  description: 'Sistema de Gestão de RH e Colaboradores do Instituto Viva Melhor',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body className={`${plusJakarta.variable} font-sans`}>{children}</body>
    </html>
  );
}
