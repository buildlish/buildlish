import Link from 'next/link'
import Image from 'next/image'
import type { ReactNode } from 'react'

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/80 border-b border-foreground/[0.06]">
        <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <Image src="/Logo.png" alt="Buildlish" width={Math.round(28 * (1041 / 275))} height={28} priority style={{ height: 28, width: 'auto' }} />
            <span className="text-foreground/40">· app</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-foreground/70">
            <Link href="/pricing" className="hover:text-foreground transition-colors">Pricing</Link>
            <a href="https://buildlish.com" className="hover:text-foreground transition-colors">Marketing</a>
            <a href="https://buildlish.com/docs" className="hover:text-foreground transition-colors">Docs</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden sm:inline-flex h-8 items-center px-3 rounded-md text-sm text-foreground/70 hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="btn-brand inline-flex h-8 items-center px-3.5 rounded-md text-sm font-medium">
              Get started
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-foreground/[0.06]">
        <div className="mx-auto max-w-6xl px-6 py-10 text-xs text-foreground/50 flex justify-between">
          <p>© {new Date().getFullYear()} Buildlish, Inc.</p>
          <p>app.buildlish.com</p>
        </div>
      </footer>
    </>
  )
}
