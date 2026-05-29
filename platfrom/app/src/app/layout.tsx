import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL('https://app.buildlish.com'),
  title: {
    default: 'Buildlish — Control plane',
    template: '%s · Buildlish',
  },
  description:
    'Create workspaces, spin up environments, deploy modules, manage domains and billing — the operational home for your Buildlish-powered business.',
  openGraph: {
    title: 'Buildlish — Control plane',
    description: 'Workspaces, environments, deployments, billing.',
    url: 'https://app.buildlish.com',
    siteName: 'Buildlish',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground">{children}</body>
    </html>
  )
}
