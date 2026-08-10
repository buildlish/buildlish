import './globals.css'
import type { Metadata } from 'next'
import { Header } from '@/components/Header'

export const metadata: Metadata = {
  title: 'Buildlish Store',
  description: 'Buildlish reference storefront — Next.js 15 + RSC',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[color:var(--border)] py-6 mt-12 text-center text-xs text-[color:var(--muted)]">
          Powered by Buildlish
        </footer>
      </body>
    </html>
  )
}
