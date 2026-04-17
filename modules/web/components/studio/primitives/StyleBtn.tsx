import React from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { LucideIcon } from 'lucide-react'

interface StyleBtnProps {
  icon: LucideIcon
  onClick: () => void
  title: string
  active?: boolean
}

export function StyleBtn({ icon: Icon, onClick, title, active }: StyleBtnProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={active ? 'default' : 'outline'} size="icon" className="h-6 w-6" onClick={onClick}>
          <Icon className="h-3 w-3" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-[10px]">{title}</TooltipContent>
    </Tooltip>
  )
}
