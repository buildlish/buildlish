import React, { useState, useEffect, useRef } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import type { FieldDefinition } from '@/types/view.types'

interface RelatedResult {
  model: string
  modelLabel: string
  fieldName: string
  records: { id: string; displayName: string }[]
}

interface CrossModelSearchProps {
  /** The search query (from parent) */
  query: string
  /** Model fields — used to find many2one relations */
  fields: Record<string, FieldDefinition>
  /** Auth token */
  token: string
  /** Whether dropdown should be visible */
  visible: boolean
  /** Called when user selects a related record to apply as filter */
  onSelectRelation: (fieldName: string, recordId: string, displayName: string) => void
  /** Called when user wants to navigate to a related record */
  onNavigateRelated?: (model: string, recordId: string) => void
  /** Called to close dropdown */
  onClose: () => void
}

export const CrossModelSearch: React.FC<CrossModelSearchProps> = ({
  query,
  fields,
  token,
  visible,
  onSelectRelation,
  onNavigateRelated: _onNavigateRelated,
  onClose,
}) => {
  const { t } = useTranslation()
  const [results, setResults] = useState<RelatedResult[]>([])
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Find many2one fields with relations
  const relationalFields = Object.entries(fields).filter(([_, def]) => {
    return (def.type === 'many2one' || def.type === 'relation') && def.relation && !def.invisible && !def.hidden
  })

  useEffect(() => {
    if (!visible || !query || query.length < 2 || relationalFields.length === 0) {
      setResults([])
      return
    }

    // Debounce
    const timer = setTimeout(() => {
      searchRelated(query)
    }, 300)

    return () => clearTimeout(timer)
  }, [query, visible])

  // Close on click outside
  useEffect(() => {
    if (!visible) return
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [visible, onClose])

  const searchRelated = async (term: string) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    const allResults: RelatedResult[] = []

    const promises = relationalFields.map(async ([fieldName, fieldDef]) => {
      try {
        const resp = await fetch(
          `/api/data/${fieldDef.relation}?search=${encodeURIComponent(term)}&limit=5`,
          {
            headers: { 'Authorization': `Bearer ${token}` },
            signal: controller.signal,
          }
        )
        if (resp.ok) {
          const data = await resp.json()
          const records = (data.data || []).map((r: any) => ({
            id: r.id,
            displayName: r.name || r.title || r.code || r.id,
          }))
          if (records.length > 0) {
            allResults.push({
              model: fieldDef.relation!,
              modelLabel: fieldDef.string || fieldName,
              fieldName,
              records,
            })
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          // Silently skip failed relations
        }
      }
    })

    await Promise.allSettled(promises)

    if (!controller.signal.aborted) {
      setResults(allResults)
      setLoading(false)
    }
  }

  if (!visible || query.length < 2) return null

  const hasResults = results.length > 0

  return (
    <div
      ref={containerRef}
      className="absolute top-full start-0 end-0 mt-1 z-50 rounded-lg border bg-popover shadow-lg overflow-hidden"
    >
      {loading && !hasResults && (
        <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">{t('base.filter.searching_related')}</span>
        </div>
      )}

      {!loading && !hasResults && (
        <div className="py-4 text-center text-sm text-muted-foreground">
          {t('base.filter.no_related_results')}
        </div>
      )}

      {hasResults && (
        <div className="max-h-64 overflow-y-auto divide-y">
          {results.map(group => (
            <div key={group.fieldName}>
              <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground bg-muted/30">
                {t(group.modelLabel)}
              </div>
              {group.records.map(record => (
                <button
                  key={record.id}
                  type="button"
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-start"
                  onClick={() => {
                    onSelectRelation(group.fieldName, record.id, record.displayName)
                    onClose()
                  }}
                >
                  <span className="truncate">{record.displayName}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
