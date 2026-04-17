import React from 'react'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import type { RecordAction } from '@/hooks/useRecordActions'
import { isActionVisible } from '@/hooks/useRecordActions'
import { useTranslation } from '@/lib/i18n'

interface RecordActionsProps {
  record: any
  actions: RecordAction[]
  onExecute: (record: any, action: RecordAction) => void
  isLoading: (recordId: string, actionCode: string) => boolean
  size?: 'sm' | 'default' | 'lg'
  className?: string
}

export const RecordActions: React.FC<RecordActionsProps> = ({
  record,
  actions,
  onExecute,
  isLoading,
  size = 'sm',
  className,
}) => {
  const { t } = useTranslation()
  const visibleActions = actions.filter(action => isActionVisible(record, action))

  if (visibleActions.length === 0) return null

  return (
    <div className={`flex items-center gap-1 ${className || ''}`} onClick={(e) => e.stopPropagation()}>
      {visibleActions.map((action) => {
        const loading = isLoading(record.id, action.code)
        return (
          <Button
            key={action.code}
            variant={(action.options?.variant as any) || 'outline'}
            size={size}
            className={size === 'sm' ? 'h-7 text-xs' : ''}
            disabled={loading}
            onClick={() => onExecute(record, action)}
          >
            {loading && <Loader2 className="h-3 w-3 animate-spin" />}
            {t(action.name)}
          </Button>
        )
      })}
    </div>
  )
}
