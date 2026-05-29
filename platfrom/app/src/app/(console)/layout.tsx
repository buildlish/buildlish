import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { readSession } from '@/lib/session'

const NAV = [
  { href: '/dashboard',     label: 'Overview',     icon: '⬢' },
  { href: '/workspaces',    label: 'Workspaces',   icon: '◰' },
  { href: '/environments',  label: 'Environments', icon: '◇' },
  { href: '/deployments',   label: 'Deployments',  icon: '▲' },
  { href: '/logs',          label: 'Logs',         icon: '◎' },
  { href: '/domains',       label: 'Domains',      icon: '◐' },
  { href: '/members',       label: 'Members',      icon: '◔' },
  { href: '/api-keys',      label: 'API keys',     icon: '◈' },
  { href: '/billing',       label: 'Billing',      icon: '◍' },
  { href: '/activity',      label: 'Activity',     icon: '◌' },
]

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const session = await readSession()
  if (!session) redirect('/login')

  const { user, workspace } = session

  return (
    <div className="flex min-h-screen">
      <aside className="w-60 border-r border-foreground/[0.06] bg-foreground/[0.015] flex flex-col">
        <Link href="/dashboard" className="h-14 px-4 flex flex-col justify-center border-b border-foreground/[0.06]">
          <Image src="/Logo.png" alt="Buildlish" width={Math.round(20 * (1041 / 275))} height={20} priority style={{ height: 20, width: 'auto' }} />
          <span className="text-[11px] text-foreground/55 mt-0.5 truncate">{workspace.name}</span>
        </Link>
        <nav className="flex-1 p-3 space-y-0.5">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-2.5 px-3 h-9 rounded-md text-sm text-foreground/70 hover:bg-foreground/[0.05] hover:text-foreground transition-colors"
            >
              <span className="text-foreground/40 text-xs w-4">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-3 border-t border-foreground/[0.06] space-y-1">
          <Link href="/account" className="flex items-center gap-2 px-3 h-9 rounded-md text-sm text-foreground/70 hover:bg-foreground/[0.05]">
            <span className="h-6 w-6 rounded-full bg-foreground/10 flex items-center justify-center text-[10px] text-foreground/60">
              {user.email.slice(0, 1).toUpperCase()}
            </span>
            <span className="truncate">{user.email}</span>
          </Link>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="w-full text-left px-3 h-8 rounded-md text-xs text-foreground/55 hover:bg-foreground/[0.05] hover:text-foreground">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="h-14 px-6 border-b border-foreground/[0.06] flex items-center justify-between">
          <div className="text-sm text-foreground/55">
            <span className="text-foreground">{workspace.slug}</span>
            <span className="text-foreground/30">.buildlish.app</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <button className="h-8 px-3 rounded-md border border-foreground/15 hover:bg-foreground/[0.04]">New environment</button>
            <button className="btn-brand h-8 px-3 rounded-md text-sm font-medium">Deploy</button>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  )
}
