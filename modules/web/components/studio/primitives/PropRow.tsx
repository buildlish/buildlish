import React from 'react'
import { Label } from '@/components/ui/label'

interface PropRowProps {
  label: string
  labelWidth?: string
  children: React.ReactNode
}

export function PropRow({ label, labelWidth = 'w-20', children }: PropRowProps) {
  return (
    <div className="flex items-center gap-2">
      <Label className={`text-[11px] text-muted-foreground ${labelWidth} shrink-0`}>{label}</Label>
      <div className="flex-1">{children}</div>
    </div>
  )
}
