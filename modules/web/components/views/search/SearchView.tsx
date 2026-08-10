import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Search, ChevronRight, FileSearch } from 'lucide-react'
import { EmptyState } from '../shared/EmptyState'
import { useNavigationStore, type MenuItem } from '@/stores/navigation'
import { modelToEndpoint } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface SearchViewProps {
  definition: any
  token: string
}

interface ModelResult {
  model: string
  label: string
  records: any[]
  total: number
}

const LIMIT_PER_MODEL = 5

export const SearchView: React.FC<SearchViewProps> = ({ definition, token }) => {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [results, setResults] = useState<ModelResult[]>([])
  const [loading, setLoading] = useState(false)

  const menuItems = useNavigationStore(s => s.menuItems)
  const navigateToRelatedRecord = useNavigationStore(s => s.navigateToRelatedRecord)

  // Debounce query (400ms)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 400)
    return () => clearTimeout(timer)
  }, [query])

  // Discover searchable models from definition or menu items
  const searchModels = useMemo(() => {
    if (definition.models && Array.isArray(definition.models)) {
      return definition.models.map((m: string) => ({ model: m, label: m }))
    }

    // Auto-discover from menu items
    const models: { model: string; label: string }[] = []
    const seen = new Set<string>()

    const walk = (items: MenuItem[]) => {
      for (const item of items) {
        if (item.model && !seen.has(item.model)) {
          seen.add(item.model)
          models.push({ model: item.model, label: item.name })
        }
        if (item.children) walk(item.children)
      }
    }

    walk(menuItems)
    return models
  }, [definition.models, menuItems])

  // Search all models
  const performSearch = useCallback(async () => {
    if (!debouncedQuery.trim() || searchModels.length === 0) {
      setResults([])
      return
    }

    setLoading(true)
    try {
      const limit = definition.limit || LIMIT_PER_MODEL
      const promises = searchModels.map(async ({ model, label }: { model: string; label: string }) => {
        try {
          const params = new URLSearchParams({
            search: debouncedQuery.trim(),
            limit: String(limit),
          })
          const res = await fetch(`/api/data/${model}?${params}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) return null
          const json = await res.json()
          return {
            model,
            label,
            records: json.data || [],
            total: json.meta?.total || 0,
          }
        } catch {
          return null
        }
      })

      const all = await Promise.all(promises)
      setResults(all.filter((r): r is ModelResult => r !== null && r.records.length > 0))
    } finally {
      setLoading(false)
    }
  }, [debouncedQuery, searchModels, token, definition.limit])

  useEffect(() => { performSearch() }, [performSearch])

  const handleClickRecord = (model: string, recordId: string) => {
    const tableName = modelToEndpoint(model)
    navigateToRelatedRecord(tableName, recordId)
  }

  // Get display values for a record
  const getRecordTitle = (record: any) => {
    return record.name || record.title || record.code || record.email || record.id
  }

  const getRecordSubtitle = (record: any) => {
    const skipKeys = new Set(['id', 'name', 'title', 'code', 'created_at', 'updated_at', 'createdAt', 'updatedAt', 'tenant_id', 'tenantId', 'company_id', 'companyId'])
    for (const [key, value] of Object.entries(record)) {
      if (skipKeys.has(key) || value == null || value === '' || typeof value === 'object') continue
      return String(value).slice(0, 80)
    }
    return null
  }

  // Highlight matching text
  const highlight = (text: string) => {
    if (!debouncedQuery.trim()) return text
    const re = new RegExp(`(${debouncedQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    const parts = text.split(re)
    return parts.map((part, i) =>
      re.test(part) ? <mark key={i} className="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5">{part}</mark> : part
    )
  }

  const totalResults = results.reduce((sum, r) => sum + r.total, 0)

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Search input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('base.view.search_placeholder') || 'Search across all records...'}
          className="pl-10 h-12 text-base"
          autoFocus
        />
      </div>

      {/* Status */}
      {debouncedQuery && !loading && (
        <p className="text-sm text-muted-foreground">
          {totalResults > 0
            ? `${totalResults} result${totalResults !== 1 ? 's' : ''} across ${results.length} model${results.length !== 1 ? 's' : ''}`
            : t('base.view.no_results')}
        </p>
      )}

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Results grouped by model */}
      {!loading && results.map(group => (
        <Card key={group.model}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">{group.label}</CardTitle>
              <Badge variant="secondary" className="text-xs">{group.total}</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {group.records.map((record: any) => {
                const title = getRecordTitle(record)
                const subtitle = getRecordSubtitle(record)
                return (
                  <button
                    key={record.id}
                    className="flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-muted/50 transition-colors"
                    onClick={() => handleClickRecord(group.model, record.id)}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {highlight(String(title))}
                      </p>
                      {subtitle && (
                        <p className="text-xs text-muted-foreground truncate">
                          {highlight(String(subtitle))}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Empty state — no query yet. Uses the shared <EmptyState>
       *  with a custom icon and title so the search view's "type to
       *  search" prompt matches the look of every other view's
       *  empty state. */}
      {!debouncedQuery && !loading && (
        <EmptyState
          type="no_data"
          icon={<FileSearch />}
          title={t('base.view.search_title') || 'Search'}
          description={
            searchModels.length > 0
              ? `Search across ${searchModels.length} model${searchModels.length !== 1 ? 's' : ''}`
              : 'No searchable models available'
          }
        />
      )}
    </div>
  )
}
