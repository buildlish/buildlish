import React from 'react'
import { useAuth, useCurrentUser } from '@/core/AppContext'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Store, Home, User, ShoppingBag, LogOut, Sparkles } from 'lucide-react'
import { PortalHome } from '../components/pages/PortalHome'
import { PortalProfile } from '../components/pages/PortalProfile'
import { PortalOrders } from '../components/pages/PortalOrders'

/**
 * PortalShell — Customer-facing shell mounted when the resolved persona
 * has shellCode='portal'.
 *
 * Intentionally minimal and visually distinct from AppShell so it's
 * obvious at a glance which shell the persona system selected. Uses
 * local state for navigation (no integration with the admin Navigation
 * store) — a real portal would mount a router, but the demo's job is
 * to prove the persona resolution loop, not to be a production storefront.
 *
 * Auto-discovered by bootstrap.ts via `modules/*\/shells/*.tsx`. The
 * filename `PortalShell.tsx` → registered shellCode `portal`.
 */

export const shellCode = 'portal'
export const label = 'Customer portal'

type Section = 'home' | 'profile' | 'orders'

const NAV: Array<{ id: Section; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home',    label: 'Home',       icon: Home },
  { id: 'profile', label: 'My profile', icon: User },
  { id: 'orders',  label: 'My orders',  icon: ShoppingBag },
]

const PortalShell: React.FC = () => {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const [section, setSection] = React.useState<Section>('home')

  const personaCode = (user as any)?.personaCode || 'unknown'
  const personaShellCode = (user as any)?.personaShellCode || 'unknown'
  const initial = (user?.displayName || user?.username || user?.email || '?').charAt(0).toUpperCase()

  return (
    <div className="min-h-screen flex flex-col bg-emerald-50/40 dark:bg-emerald-950/10">
      {/* Brand strip — distinctly green to make the shell switch visible. */}
      <header className="h-14 border-b border-emerald-200/60 dark:border-emerald-900/40 bg-white dark:bg-zinc-950 flex items-center px-4 gap-4">
        <div className="flex items-center gap-2 font-semibold">
          <Store className="h-5 w-5 text-emerald-600" />
          <span>Portal</span>
        </div>

        <div className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-emerald-100/70 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
          <Sparkles className="h-3 w-3" />
          persona <code className="font-mono">{personaCode}</code> → shell <code className="font-mono">{personaShellCode}</code>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end text-xs leading-tight">
            <span className="font-medium">{user?.displayName || user?.username || 'Guest'}</span>
            <span className="text-muted-foreground">{user?.email}</span>
          </div>
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-emerald-600 text-white text-xs">{initial}</AvatarFallback>
          </Avatar>
          <Button variant="ghost" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4 mr-1.5" /> Sign out
          </Button>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Side nav — local state, no router. */}
        <nav className="w-56 border-r border-emerald-200/60 dark:border-emerald-900/40 bg-white/60 dark:bg-zinc-950/60 p-2">
          {NAV.map((item) => {
            const active = section === item.id
            const Icon = item.icon
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={[
                  'w-full text-left flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
                  active
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'
                    : 'hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-zinc-700 dark:text-zinc-300',
                ].join(' ')}
              >
                <Icon className="h-4 w-4" /> {item.label}
              </button>
            )
          })}
        </nav>

        {/* Content area */}
        <main className="flex-1 p-6 overflow-auto">
          {section === 'home' && <PortalHome />}
          {section === 'profile' && <PortalProfile />}
          {section === 'orders' && <PortalOrders />}
        </main>
      </div>
    </div>
  )
}

export default PortalShell
