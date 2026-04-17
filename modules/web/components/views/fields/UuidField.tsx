import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'

interface UuidFieldProps {
  name: string
  label: string
  value?: string
  readonly?: boolean
}

export const UuidField: React.FC<UuidFieldProps> = ({
  name,
  label,
  value,
  readonly = true
}) => {
  const { t } = useTranslation()

  const handleCopy = () => {
    if (value) {
      navigator.clipboard.writeText(value)
      toast.success(t('base.field.uuid_copied'))
    }
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} />
      <div className="flex gap-2">
        <Input
          id={name}
          name={name}
          value={value || ''}
          readOnly
          disabled={readonly}
          className="font-mono text-xs flex-1"
        />
        {value && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleCopy}
          >
            <Copy className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
