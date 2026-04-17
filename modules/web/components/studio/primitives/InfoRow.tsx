import React from 'react'

interface InfoRowProps {
  label: string
  value: string
}

export function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div className="flex gap-1">
      <span className="text-muted-foreground/60 shrink-0">{label}:</span>
      <span className="text-foreground/70 truncate">{value}</span>
    </div>
  )
}
