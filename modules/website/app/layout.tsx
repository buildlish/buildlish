import type { Metadata } from 'next'
import { getDefaultTheme, getNavigation, resolveCurrentProject } from '@/lib/api'
import type { WebNavItem } from '@/lib/api'
import Link from 'next/link'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const project = await resolveCurrentProject()
  return {
    title: project?.name || 'Website',
    description: project?.description || 'Powered by Tedred ERP',
  }
}

function HeaderNav({ items, logo }: { items: WebNavItem[]; logo?: string }) {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-xl font-bold text-gray-900">
          {logo ? (
            <img src={logo} alt="Logo" className="h-8" />
          ) : (
            'Website'
          )}
        </Link>
        <nav className="flex items-center gap-6">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.url || '/'}
              target={item.target === '_blank' ? '_blank' : undefined}
              className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}

function FooterNav({ items }: { items: WebNavItem[] }) {
  return (
    <footer className="border-t border-gray-200 bg-gray-50">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <nav className="flex flex-wrap justify-center gap-6">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.url || '/'}
              target={item.target === '_blank' ? '_blank' : undefined}
              className="text-sm text-gray-500 transition-colors hover:text-gray-700"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <p className="mt-6 text-center text-xs text-gray-400">
          Powered by Tedred ERP
        </p>
      </div>
    </footer>
  )
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [project, theme, headerItems, footerItems] = await Promise.all([
    resolveCurrentProject(),
    getDefaultTheme(),
    getNavigation('header'),
    getNavigation('footer'),
  ])

  const cssVars = theme?.colors
    ? {
        '--color-primary': theme.colors.primary,
        '--color-secondary': theme.colors.secondary,
        '--color-accent': theme.colors.accent,
        '--color-background': theme.colors.background,
        '--color-surface': theme.colors.surface,
        '--color-text': theme.colors.text,
        '--color-text-muted': theme.colors.textMuted,
        '--color-border': theme.colors.border,
        '--font-heading': theme.fonts?.heading || 'Inter',
        '--font-body': theme.fonts?.body || 'Inter',
      } as React.CSSProperties
    : {}

  return (
    <html lang="en" suppressHydrationWarning>
      <body style={cssVars} className="min-h-screen bg-white text-gray-900 antialiased" suppressHydrationWarning>
        <HeaderNav items={headerItems} logo={project?.logoUrl || theme?.logoUrl} />
        <main className="min-h-[calc(100vh-140px)]">{children}</main>
        <FooterNav items={footerItems} />
        {theme?.customCss && (
          <style dangerouslySetInnerHTML={{ __html: theme.customCss }} />
        )}
      </body>
    </html>
  )
}
