import React, { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Search, SlidersHorizontal, X, Bookmark, BookmarkCheck, Trash2, ListFilter } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { AdvancedFilterModal } from '../search/AdvancedFilterModal'
import { CrossModelSearch } from '../search/CrossModelSearch'
import type { FilterGroup } from '@/types/view.types'

// ── Types ──────────────────────────────────────────────────────────────

interface SavedFilter {
  id: string
  name: string
  filter: string
  autoFilters: Record<string, string>
  /** Advanced filter group (v2) */
  advanced?: FilterGroup
}

export interface SearchFilterBarProps {
  /** View definition — reads filters, _autoFilters, search flag, fields */
  definition: any
  /** Current search term */
  searchTerm: string
  onSearchChange: (term: string) => void
  onSearch?: () => void
  /** Selected predefined filter id */
  selectedFilter: string
  onFilterChange: (filterId: string) => void
  /** Auto-filter field values: { fieldName: selectedValue } */
  autoFilterValues: Record<string, string>
  onAutoFilterChange: (values: Record<string, string>) => void
  /** Advanced filter group */
  advancedFilter?: FilterGroup
  onAdvancedFilterChange?: (group: FilterGroup) => void
  /** Model identifier — used as localStorage key for saved filters */
  model?: string
  /** Auth token for cross-model search */
  token?: string
  /** Additional elements to render on the right side (create button, etc.) */
  children?: React.ReactNode
}

// ── Saved-filters helpers ──────────────────────────────────────────────

function getSavedFiltersKey(model: string): string {
  return `buildlish_saved_filters_${model}`
}

function loadSavedFilters(model?: string): SavedFilter[] {
  if (!model) return []
  try {
    const raw = localStorage.getItem(getSavedFiltersKey(model))
    return raw ? (JSON.parse(raw) as SavedFilter[]) : []
  } catch {
    return []
  }
}

function persistSavedFilters(model: string, filters: SavedFilter[]): void {
  try {
    localStorage.setItem(getSavedFiltersKey(model), JSON.stringify(filters))
  } catch {
    // localStorage unavailable — silently ignore
  }
}

function createEmptyGroup(): FilterGroup {
  return { operator: 'AND', conditions: [], groups: [] }
}

function isGroupEmpty(group: FilterGroup): boolean {
  return group.conditions.length === 0 && group.groups.length === 0
}

// ── Component ──────────────────────────────────────────────────────────

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  definition,
  searchTerm,
  onSearchChange,
  onSearch,
  selectedFilter,
  onFilterChange,
  autoFilterValues,
  onAutoFilterChange,
  advancedFilter,
  onAdvancedFilterChange,
  model,
  token,
  children,
}) => {
  const { t } = useTranslation()
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>(() =>
    loadSavedFilters(model)
  )
  const [savingFilter, setSavingFilter] = useState(false)
  const [filterName, setFilterName] = useState('')

  // Advanced filter modal
  const [showAdvancedModal, setShowAdvancedModal] = useState(false)
  const localAdvancedFilter = advancedFilter || createEmptyGroup()

  // Cross-model search
  const [showCrossModelSearch, setShowCrossModelSearch] = useState(false)

  const effectiveModel = model || definition?.model
  const fields = definition?.fields || {}

  const hasFilters = (definition.filters && definition.filters.length > 0) ||
    (definition._autoFilters && definition._autoFilters.length > 0)

  const advancedConditionCount = advancedFilter ? countConditions(advancedFilter) : 0

  const activeFilterCount = (selectedFilter && selectedFilter !== 'all' ? 1 : 0) +
    Object.values(autoFilterValues).filter(v => v && v !== '__all__').length +
    (advancedConditionCount > 0 ? 1 : 0)

  const hasActiveFilters = activeFilterCount > 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSearch?.()
  }

  // ── Advanced filter ─────────────────────────────────────────────────

  const handleAdvancedApply = useCallback((group: FilterGroup) => {
    onAdvancedFilterChange?.(group)
  }, [onAdvancedFilterChange])

  const handleAdvancedSaveAsFavorite = useCallback((name: string, group: FilterGroup) => {
    if (!effectiveModel) return
    const newFilter: SavedFilter = {
      id: `sf_${Date.now()}`,
      name,
      filter: selectedFilter,
      autoFilters: { ...autoFilterValues },
      advanced: group,
    }
    const updated = [...savedFilters, newFilter]
    setSavedFilters(updated)
    persistSavedFilters(effectiveModel, updated)
  }, [effectiveModel, selectedFilter, autoFilterValues, savedFilters])

  // ── Cross-model search ──────────────────────────────────────────────

  const handleSelectRelation = useCallback((fieldName: string, recordId: string, _displayName: string) => {
    onAutoFilterChange({ ...autoFilterValues, [fieldName]: recordId })
    setShowCrossModelSearch(false)
  }, [autoFilterValues, onAutoFilterChange])

  // ── Save / load / delete saved filters ───────────────────────────

  const handleSaveFilter = useCallback(() => {
    if (!effectiveModel || !filterName.trim()) return
    const newFilter: SavedFilter = {
      id: `sf_${Date.now()}`,
      name: filterName.trim(),
      filter: selectedFilter,
      autoFilters: { ...autoFilterValues },
      advanced: advancedFilter && !isGroupEmpty(advancedFilter) ? advancedFilter : undefined,
    }
    const updated = [...savedFilters, newFilter]
    setSavedFilters(updated)
    persistSavedFilters(effectiveModel, updated)
    setFilterName('')
    setSavingFilter(false)
  }, [effectiveModel, filterName, selectedFilter, autoFilterValues, advancedFilter, savedFilters])

  const handleDeleteSavedFilter = useCallback(
    (filterId: string) => {
      if (!effectiveModel) return
      const updated = savedFilters.filter((f) => f.id !== filterId)
      setSavedFilters(updated)
      persistSavedFilters(effectiveModel, updated)
    },
    [effectiveModel, savedFilters]
  )

  const handleApplySavedFilter = useCallback(
    (saved: SavedFilter) => {
      onFilterChange(saved.filter || 'all')
      onAutoFilterChange(saved.autoFilters || {})
      if (saved.advanced && onAdvancedFilterChange) {
        onAdvancedFilterChange(saved.advanced)
      }
    },
    [onFilterChange, onAutoFilterChange, onAdvancedFilterChange]
  )

  const handleFilterNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSaveFilter()
    }
    if (e.key === 'Escape') {
      setSavingFilter(false)
      setFilterName('')
    }
  }

  // Check if there are many2one fields for cross-model search
  const hasRelationalFields = token && Object.values(fields).some(
    (def: any) => (def.type === 'many2one' || def.type === 'relation') && def.relation && !def.invisible && !def.hidden
  )

  return (
    <div className="space-y-2">
      {/* Pinned favorites bar */}
      {savedFilters.length > 0 && (
        <div className="flex gap-1.5 flex-wrap items-center">
          {savedFilters.map((sf) => (
            <div key={sf.id} className="group flex items-center gap-0.5">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={() => handleApplySavedFilter(sf)}
              >
                <BookmarkCheck className="h-3 w-3 text-muted-foreground" />
                {sf.name}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleDeleteSavedFilter(sf.id)}
                title={t('base.action.delete')}
              >
                <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Main toolbar row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 items-center flex-wrap">
          {/* Search with Cmd+K hint + cross-model dropdown */}
          {definition.search !== false && (
            <form onSubmit={handleSubmit} className="relative max-w-sm">
              <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => {
                  onSearchChange(e.target.value)
                  if (hasRelationalFields && e.target.value.length >= 2) {
                    setShowCrossModelSearch(true)
                  } else {
                    setShowCrossModelSearch(false)
                  }
                }}
                onFocus={() => {
                  if (hasRelationalFields && searchTerm.length >= 2) {
                    setShowCrossModelSearch(true)
                  }
                }}
                placeholder={`${t('base.action.search')}...`}
                className="ps-9 pe-16"
              />
              <kbd className="absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none hidden sm:inline-flex h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">
                {'\u2318'}K
              </kbd>

              {/* Cross-model search dropdown */}
              {hasRelationalFields && token && (
                <CrossModelSearch
                  query={searchTerm}
                  fields={fields}
                  token={token}
                  visible={showCrossModelSearch}
                  onSelectRelation={handleSelectRelation}
                  onClose={() => setShowCrossModelSearch(false)}
                />
              )}
            </form>
          )}

          {/* Filter toggle button */}
          {hasFilters && (
            <Button
              variant={showFilterPanel ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowFilterPanel(!showFilterPanel)}
              className="gap-1.5"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {t('base.action.filter')}
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="h-5 min-w-[20px] px-1 text-[10px]">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
          )}

          {/* Advanced filter button */}
          {onAdvancedFilterChange && Object.keys(fields).length > 0 && (
            <Button
              variant={advancedConditionCount > 0 ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowAdvancedModal(true)}
              className="gap-1.5"
            >
              <ListFilter className="h-4 w-4" />
              {t('base.filter.advanced')}
              {advancedConditionCount > 0 && (
                <Badge variant="secondary" className="h-5 min-w-[20px] px-1 text-[10px]">
                  {advancedConditionCount}
                </Badge>
              )}
            </Button>
          )}

          {/* Active filter tags */}
          {activeFilterCount > 0 && (
            <div className="flex gap-1 items-center flex-wrap">
              {selectedFilter && selectedFilter !== 'all' && (
                <Badge variant="outline" className="gap-1 text-xs">
                  {t(definition.filters?.find((f: any) => f.id === selectedFilter)?.name || '')}
                  <X className="h-3 w-3 cursor-pointer" onClick={() => onFilterChange('all')} />
                </Badge>
              )}
              {Object.entries(autoFilterValues).map(([field, value]) => {
                if (!value || value === '__all__') return null
                const filter = definition._autoFilters?.find((f: any) => f.field === field)
                if (!filter) return null
                const label = filter.type === 'boolean'
                  ? filter.name
                  : `${filter.name}: ${filter.options?.find((o: any) => o.value === value)?.label || value}`
                return (
                  <Badge key={field} variant="outline" className="gap-1 text-xs">
                    {label}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => {
                      const next = { ...autoFilterValues }
                      delete next[field]
                      onAutoFilterChange(next)
                    }} />
                  </Badge>
                )
              })}
              {advancedConditionCount > 0 && (
                <Badge variant="outline" className="gap-1 text-xs">
                  {t('base.filter.advanced')} ({advancedConditionCount})
                  <X className="h-3 w-3 cursor-pointer" onClick={() => onAdvancedFilterChange?.(createEmptyGroup())} />
                </Badge>
              )}
              {activeFilterCount > 1 && (
                <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => {
                  onFilterChange('all')
                  onAutoFilterChange({})
                  onAdvancedFilterChange?.(createEmptyGroup())
                }}>
                  {t('base.action.clear')}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Right side — actions, pagination, etc. passed as children */}
        {children && (
          <div className="flex items-center gap-2">
            {children}
          </div>
        )}
      </div>

      {/* Collapsible filter panel */}
      {showFilterPanel && hasFilters && (
        <div className="rounded-lg border bg-muted/30 p-3 space-y-3">
          {/* Predefined filters */}
          {definition.filters && definition.filters.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">{t('base.action.quick_filters')}</span>
              <div className="flex gap-1.5 flex-wrap">
                {definition.filters.map((filter: any) => (
                  <Button
                    key={filter.id}
                    variant={selectedFilter === filter.id ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => onFilterChange(filter.id)}
                  >
                    {t(filter.name)}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Auto-generated model filters */}
          {definition._autoFilters && definition._autoFilters.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">{t('base.action.field_filters')}</span>
              <div className="flex gap-2 flex-wrap items-center">
                {definition._autoFilters.map((filter: any) => {
                  if (filter.type === 'selection' && filter.options) {
                    return (
                      <Select
                        key={filter.id}
                        value={autoFilterValues[filter.field] || '__all__'}
                        onValueChange={(v) =>
                          onAutoFilterChange({ ...autoFilterValues, [filter.field]: v })
                        }
                      >
                        <SelectTrigger className="h-7 w-auto text-xs">
                          <SelectValue placeholder={filter.name} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">{filter.name}</SelectItem>
                          {filter.options.map((opt: any) => (
                            <SelectItem key={opt.value} value={String(opt.value)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )
                  }
                  if (filter.type === 'boolean') {
                    const isActive = autoFilterValues[filter.field] === '__true__'
                    return (
                      <Button
                        key={filter.id}
                        variant={isActive ? 'default' : 'outline'}
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => onAutoFilterChange({
                          ...autoFilterValues,
                          [filter.field]: isActive ? '__all__' : '__true__',
                        })}
                      >
                        {filter.name}
                      </Button>
                    )
                  }
                  return null
                })}
              </div>
            </div>
          )}

          {/* Saved filters */}
          {effectiveModel && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t('base.action.saved_filters')}
                </span>
                {hasActiveFilters && !savingFilter && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs px-2 gap-1"
                    onClick={() => setSavingFilter(true)}
                  >
                    <Bookmark className="h-3 w-3" />
                    {t('base.action.save')}
                  </Button>
                )}
              </div>

              {/* Save filter form */}
              {savingFilter && (
                <div className="flex gap-2 items-center">
                  <Input
                    value={filterName}
                    onChange={(e) => setFilterName(e.target.value)}
                    onKeyDown={handleFilterNameKeyDown}
                    placeholder={t('base.action.filter_name')}
                    className="h-7 text-xs max-w-[200px]"
                    autoFocus
                  />
                  <Button
                    variant="default"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={handleSaveFilter}
                    disabled={!filterName.trim()}
                  >
                    {t('base.action.save')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setSavingFilter(false)
                      setFilterName('')
                    }}
                  >
                    {t('base.action.cancel')}
                  </Button>
                </div>
              )}

              {savedFilters.length === 0 && !savingFilter && (
                <p className="text-xs text-muted-foreground">
                  {t('base.action.no_saved_filters')}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Advanced filter modal */}
      {onAdvancedFilterChange && (
        <AdvancedFilterModal
          open={showAdvancedModal}
          onOpenChange={setShowAdvancedModal}
          fields={fields}
          filterGroup={localAdvancedFilter}
          onApply={handleAdvancedApply}
          onSaveAsFavorite={effectiveModel ? handleAdvancedSaveAsFavorite : undefined}
        />
      )}
    </div>
  )
}

function countConditions(group: FilterGroup): number {
  let count = group.conditions.length
  for (const sub of group.groups) {
    count += countConditions(sub)
  }
  return count
}
