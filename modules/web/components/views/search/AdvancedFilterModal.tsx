import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { SlidersHorizontal, Bookmark, RotateCcw } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { FilterGroupBuilder } from './FilterGroupBuilder'
import type { FilterGroup, FieldDefinition } from '@/types/view.types'

interface AdvancedFilterModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  fields: Record<string, FieldDefinition>
  /** Current advanced filter state */
  filterGroup: FilterGroup
  /** Called when user applies the filter */
  onApply: (group: FilterGroup) => void
  /** Called when user saves as favorite */
  onSaveAsFavorite?: (name: string, group: FilterGroup) => void
}

function createEmptyGroup(): FilterGroup {
  return { operator: 'AND', conditions: [], groups: [] }
}

function isGroupEmpty(group: FilterGroup): boolean {
  return group.conditions.length === 0 && group.groups.length === 0
}

export const AdvancedFilterModal: React.FC<AdvancedFilterModalProps> = ({
  open,
  onOpenChange,
  fields,
  filterGroup,
  onApply,
  onSaveAsFavorite,
}) => {
  const { t } = useTranslation()
  const [localGroup, setLocalGroup] = useState<FilterGroup>(filterGroup)
  const [savingFavorite, setSavingFavorite] = useState(false)
  const [favoriteName, setFavoriteName] = useState('')

  // Sync when modal opens
  React.useEffect(() => {
    if (open) {
      setLocalGroup(filterGroup)
      setSavingFavorite(false)
      setFavoriteName('')
    }
  }, [open, filterGroup])

  const handleApply = () => {
    onApply(localGroup)
    onOpenChange(false)
  }

  const handleClear = () => {
    const empty = createEmptyGroup()
    setLocalGroup(empty)
    onApply(empty)
    onOpenChange(false)
  }

  const handleSaveFavorite = () => {
    if (!favoriteName.trim()) return
    onSaveAsFavorite?.(favoriteName.trim(), localGroup)
    setSavingFavorite(false)
    setFavoriteName('')
  }

  const conditionCount = countConditions(localGroup)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5" />
            {t('base.filter.advanced_filters')}
            {conditionCount > 0 && (
              <span className="text-xs font-normal text-muted-foreground">
                ({conditionCount} {conditionCount === 1 ? t('base.filter.condition') : t('base.filter.conditions')})
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <Separator />

        {/* Filter builder — scrollable area */}
        <div className="flex-1 overflow-y-auto py-4 px-1 min-h-[200px]">
          <FilterGroupBuilder
            group={localGroup}
            onChange={setLocalGroup}
            fields={fields}
          />

          {isGroupEmpty(localGroup) && (
            <p className="text-sm text-muted-foreground text-center py-8">
              {t('base.filter.no_conditions')}
            </p>
          )}
        </div>

        <Separator />

        {/* Save as favorite */}
        {savingFavorite && (
          <div className="flex items-center gap-2 py-2">
            <Input
              value={favoriteName}
              onChange={e => setFavoriteName(e.target.value)}
              placeholder={t('base.filter.favorite_name')}
              className="h-8 text-sm flex-1"
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter') handleSaveFavorite()
                if (e.key === 'Escape') setSavingFavorite(false)
              }}
            />
            <Button size="sm" className="h-8" onClick={handleSaveFavorite} disabled={!favoriteName.trim()}>
              {t('base.action.save')}
            </Button>
            <Button variant="ghost" size="sm" className="h-8" onClick={() => setSavingFavorite(false)}>
              {t('base.action.cancel')}
            </Button>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <div className="flex gap-2 flex-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1"
              onClick={handleClear}
              disabled={isGroupEmpty(localGroup)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('base.filter.clear_all')}
            </Button>
            {onSaveAsFavorite && !savingFavorite && !isGroupEmpty(localGroup) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1"
                onClick={() => setSavingFavorite(true)}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {t('base.filter.save_as_favorite')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t('base.action.cancel')}
            </Button>
            <Button onClick={handleApply}>
              {t('base.filter.apply_filters')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function countConditions(group: FilterGroup): number {
  let count = group.conditions.length
  for (const sub of group.groups) {
    count += countConditions(sub)
  }
  return count
}
