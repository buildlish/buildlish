import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'

interface StyleSectionProps {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}

export function StyleSection({ title, defaultOpen = false, children }: StyleSectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1 w-full text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors">
        <ChevronRight className={`h-3 w-3 transition-transform ${open ? 'rotate-90' : ''}`} />
        {title}
      </button>
      {open && <div className="mt-2 space-y-2 pl-1">{children}</div>}
    </div>
  )
}
