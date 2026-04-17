import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'Buildlish — The Open-Source Framework for Business Applications',
  description: 'Define models declaratively. Get database, REST API, React UI, and AI tools automatically. Build ERP, CRM, or any business app in TypeScript.',
  keywords: ['open-source', 'erp', 'crm', 'framework', 'typescript', 'react', 'mcp', 'ai', 'business-apps'],
  openGraph: {
    title: 'Buildlish — The Open-Source Framework for Business Applications',
    description: 'Define models declaratively. Get database, REST API, React UI, and AI tools automatically.',
    url: 'https://buildlish.com',
    siteName: 'Buildlish',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Buildlish — Open-Source Business Framework',
    description: 'Define models. Get everything. Build ERP, CRM, or any business app in TypeScript.',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
