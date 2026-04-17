import React from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Settings2, RotateCcw } from 'lucide-react'
import type { ColumnConfig } from '@/hooks/useColumnResize'
import { useTranslation } from '@/lib/i18n'

interface ColumnToggleProps {
  columns: ColumnConfig[]
  onToggle: (key: string) => void
  onReset: () => void
}

export const ColumnToggle: React.FC<ColumnToggleProps> = ({ columns, onToggle, onReset }) => {
  const { t } = useTranslation()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 px-2">
          <Settings2 className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 max-h-80 overflow-y-auto">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>{t('base.view.columns')}</span>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onReset}>
            <RotateCcw className="h-3 w-3 me-1" />
            {t('base.action.reset')}
          </Button>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((col) => (
          <label
            key={col.key}
            className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer hover:bg-accent rounded-sm"
          >
            <Checkbox
              checked={col.visible}
              onCheckedChange={() => onToggle(col.key)}
            />
            <span className="truncate">{t(col.label)}</span>
          </label>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
