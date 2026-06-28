import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BloomDo — Produtividade para TDAH',
  description: 'O app de tarefas que cresce com você. Projetado para mentes com TDAH.',
  icons: { icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"><text y="32" font-size="32">🌿</text></svg>' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
