import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: {
    default: 'Strema — Madeireira',
    template: '%s | Strema',
  },
  description:
    'Plataforma B2B para cotação e compra de paletes. Agilidade, transparência e o melhor preço para sua empresa.',
  robots: {
    index: false, // plataforma B2B — não indexar publicamente
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
