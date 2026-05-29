import type { ReactNode } from 'react'

export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string
  hint?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-foreground/15 p-12 text-center bg-foreground/[0.01]">
      {icon && <div className="mx-auto mb-4 h-10 w-10 rounded-full border border-foreground/10 flex items-center justify-center text-foreground/40">{icon}</div>}
      <h3 className="text-base font-semibold">{title}</h3>
      {hint && <p className="mt-2 text-sm text-foreground/55 max-w-md mx-auto">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
