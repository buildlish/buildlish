import React from 'react'

interface PropGroupProps {
  title: string
  children: React.ReactNode
}

export function PropGroup({ title, children }: PropGroupProps) {
  return (
    <div>
      <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}
