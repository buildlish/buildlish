import React from 'react'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip'
import { CircleHelp } from 'lucide-react'

interface FieldLabelProps {
  htmlFor?: string
  label: string
  required?: boolean
  help?: string
  className?: string
  children?: React.ReactNode
}

export const FieldLabel: React.FC<FieldLabelProps> = ({
  htmlFor,
  label,
  required,
  help,
  className,
  children,
}) => {
  return (
    <Label htmlFor={htmlFor} className={className || 'flex items-center gap-1.5'}>
      {label}
      {required && <span className="text-destructive ms-1">*</span>}
      {help && (
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <CircleHelp className="h-3.5 w-3.5 text-muted-foreground cursor-help shrink-0" />
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
              {help}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {children}
    </Label>
  )
}
