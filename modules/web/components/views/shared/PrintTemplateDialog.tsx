import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

export interface PrintTemplate {
  id: string
  name: string
  description?: string
  orientation: 'portrait' | 'landscape'
}

interface PrintTemplateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  templates: PrintTemplate[]
  onSelect: (templateId: string) => void
}

export const PrintTemplateDialog: React.FC<PrintTemplateDialogProps> = ({
  open,
  onOpenChange,
  templates,
  onSelect,
}) => {
  const { t } = useTranslation()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('base.print.choose_template') || 'Choose Print Template'}</DialogTitle>
          <DialogDescription>
            {t('base.print.choose_template_desc') || 'Select which template to use for printing this document.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-2">
          {templates.map((tmpl) => (
            <Button
              key={tmpl.id}
              variant="outline"
              className="h-auto justify-start gap-3 px-4 py-3"
              onClick={() => {
                onSelect(tmpl.id)
                onOpenChange(false)
              }}
            >
              <div className={cn(
                'flex items-center justify-center rounded border bg-muted',
                tmpl.orientation === 'landscape' ? 'h-6 w-8' : 'h-8 w-6'
              )}>
                <FileText className="h-3 w-3 text-muted-foreground" />
              </div>
              <div className="flex flex-col items-start text-start">
                <span className="text-sm font-medium">{tmpl.name}</span>
                <span className="text-xs text-muted-foreground capitalize">
                  {tmpl.orientation}
                  {tmpl.description ? ` — ${tmpl.description}` : ''}
                </span>
              </div>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
