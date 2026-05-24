import React from 'react'
import { useCurrentUser } from '@/core/AppContext'

export const PortalProfile: React.FC = () => {
  const user = useCurrentUser()

  const rows: Array<[string, string | null | undefined]> = [
    ['User ID',        user?.id],
    ['Username',       user?.username],
    ['Display name',   user?.displayName],
    ['Email',          user?.email],
    ['Type',           (user as any)?.type],
    ['Persona code',   (user as any)?.personaCode],
    ['Persona shell',  (user as any)?.personaShellCode],
    ['Tenant ID',      (user as any)?.tenantId],
    ['Company ID',     (user as any)?.companyId],
  ]

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-xl font-semibold mb-1">My profile</h2>
      <p className="text-sm text-muted-foreground mb-6">
        These values are exactly what the portal received from the auth API. Useful for
        confirming the persona resolver actually fired.
      </p>

      <div className="rounded-lg border border-emerald-200/60 dark:border-emerald-900/40 bg-white dark:bg-zinc-950 divide-y divide-emerald-100 dark:divide-emerald-900/40">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="col-span-2 font-mono break-all">{v || <span className="text-muted-foreground italic">—</span>}</dd>
          </div>
        ))}
      </div>
    </div>
  )
}
