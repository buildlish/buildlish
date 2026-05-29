import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL('https://buildlish.com'),
  title: {
    default: 'Buildlish — From sentence to software',
    template: '%s · Buildlish',
  },
  description:
    'Describe what you need. Buildlish writes the data model, generates the UI, and ships a production-ready app you can hand to people today.',
  keywords: ['AI app builder', 'prompt to app', 'internal tools', 'customer portal', 'dashboard builder', 'no-code', 'low-code'],
  icons: {
    icon: '/Logo.png',
    apple: '/Logo.png',
  },
  openGraph: {
    title: 'Buildlish — From sentence to software',
    description:
      'Describe what you need. Buildlish writes the data model, generates the UI, and ships a production-ready app you can hand to people today.',
    url: 'https://buildlish.com',
    siteName: 'Buildlish',
    type: 'website',
    images: [{ url: '/Logo.png', width: 1041, height: 275, alt: 'Buildlish' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Buildlish — From sentence to software',
    description: 'Describe what you need. Buildlish writes the data model, generates the UI, and ships a real app.',
    images: ['/Logo.png'],
  },
  // White-only marketing site. Tell the browser to keep status bar /
  // scrollbar / native form chrome on the light side regardless of OS
  // dark-mode preference.
  themeColor: '#ffffff',
  colorScheme: 'light',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">{children}</body>
    </html>
  )
}
