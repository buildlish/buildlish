import { useState, useCallback, useMemo } from 'react'
import type { Domain, DomainExpression } from '@/lib/domain'
import type { DashboardFilterDefinition } from '@/types/view.types'

export function useDashboardFilters(filterDefs: DashboardFilterDefinition[]) {
  const [filters, setFilters] = useState<Record<string, any>>(() => {
    const defaults: Record<string, any> = {}
    for (const f of filterDefs) {
      if (f.defaultValue !== undefined) defaults[f.field] = f.defaultValue
    }
    return defaults
  })

  const setFilter = useCallback((field: string, value: any) => {
    setFilters(prev => {
      if (value === null || value === undefined || value === '') {
        const next = { ...prev }
        delete next[field]
        return next
      }
      return { ...prev, [field]: value }
    })
  }, [])

  const buildDomain = useCallback((): Domain => {
    const expressions: DomainExpression[] = []

    for (const def of filterDefs) {
      const value = filters[def.field]
      if (value === undefined || value === null || value === '') continue

      switch (def.type) {
        case 'daterange':
          if (value.from) expressions.push([def.field, '>=', value.from])
          if (value.to) expressions.push([def.field, '<=', value.to])
          break
        case 'selection':
        case 'many2one':
          expressions.push([def.field, '=', value])
          break
        case 'boolean':
          expressions.push([def.field, '=', value])
          break
      }
    }

    if (expressions.length === 0) return []
    if (expressions.length === 1) return expressions[0] as Domain
    return expressions as Domain
  }, [filterDefs, filters])

  const domain = useMemo(() => buildDomain(), [buildDomain])

  return { filters, setFilter, domain, buildDomain }
}
