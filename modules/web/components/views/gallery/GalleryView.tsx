import React, { useState, useMemo, useEffect } from 'react'
import { ModelCard, type ModelCardField } from '@/components/views/ModelCard'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Loader2, ImageOff } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import type { SearchParams } from '@/lib/searchApi'
import { useModelList } from '@/hooks/useModelQuery'

interface GalleryViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

const SYSTEM_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId', 'company_id', 'companyId',
])

const PAGE_SIZE = 24

export const GalleryView: React.FC<GalleryViewProps> = ({
  definition,
  token,
  onNavigate,
  searchParams,
}) => {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [allRecords, setAllRecords] = useState<any[]>([])

  const fields: Record<string, any> = definition.fields || {}
  const fieldNames = Object.keys(fields).filter(f => !SYSTEM_FIELDS.has(f))

  // Auto-detect key fields
  const titleField = useMemo(() => {
    if (definition.titleField) return definition.titleField
    if (fields.name) return 'name'
    if (fields.title) return 'title'
    return fieldNames.find(f => fields[f]?.type === 'string') || fieldNames[0] || 'name'
  }, [definition.titleField, fields, fieldNames])

  const imageField = useMemo(() => {
    if (definition.imageField) return definition.imageField
    return fieldNames.find(f => fields[f]?.widget === 'image')
  }, [definition.imageField, fields, fieldNames])

  const badgeField = useMemo(() => {
    return fieldNames.find(f =>
      (fields[f]?.type === 'selection' || fields[f]?.type === 'enum') &&
      fields[f]?.widget === 'badge'
    ) || fieldNames.find(f =>
      fields[f]?.type === 'selection' || fields[f]?.type === 'enum'
    )
  }, [fields, fieldNames])

  // Card body fields — up to 4, excluding title/image/badge
  const cardFields = useMemo(() => {
    return (definition.cardFields || fieldNames)
      .filter((f: string) => f !== titleField && f !== imageField && f !== badgeField)
      .slice(0, 4)
  }, [definition.cardFields, fieldNames, titleField, imageField, badgeField])

  const imageLayout = (definition.imageLayout as 'cover' | 'avatar') || 'cover'

  // Reset page when search params change
  const searchParamsKey = searchParams ? JSON.stringify(searchParams) : ''
  useEffect(() => {
    setPage(1)
    setAllRecords([])
  }, [searchParamsKey])

  // Fetch current page via react-query
  const { data: queryResult, isLoading: loading, isFetching } = useModelList({
    model: definition.model,
    token,
    page,
    pageSize: PAGE_SIZE,
    searchParams,
  })

  const currentPageData = queryResult?.data || []
  const total = queryResult?.meta?.total || 0

  // Accumulate records for infinite scroll (load-more)
  useEffect(() => {
    if (currentPageData.length > 0) {
      setAllRecords(prev => {
        if (page === 1) return currentPageData
        // Append new page, avoiding duplicates
        const existingIds = new Set(prev.map((r: any) => r.id))
        const newItems = currentPageData.filter((r: any) => !existingIds.has(r.id))
        return [...prev, ...newItems]
      })
    }
  }, [currentPageData, page])

  const records = allRecords
  const hasMore = records.length < total
  const loadingMore = page > 1 && isFetching

  const handleLoadMore = () => setPage(prev => prev + 1)

  // Loading skeleton
  if (loading && records.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-2">
            {imageLayout === 'cover' && <Skeleton className="aspect-video w-full rounded-t-lg" />}
            <div className="p-4 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  // Empty state
  if (records.length === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <ImageOff className="h-12 w-12 mb-4 opacity-40" />
        <p className="text-lg font-medium">
          {searchParams?.search ? t('base.view.no_results') : t('base.view.no_records')}
        </p>
        {searchParams?.search && (
          <p className="text-sm mt-1">{t('base.view.try_different_search')}</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {records.map(record => {
          const titleValue = record[titleField] || record.name || t('base.field.untitled')

          const mcFields: ModelCardField[] = cardFields
            .map((fieldName: string) => {
              const fieldDef = fields[fieldName]
              if (!fieldDef || record[fieldName] === null || record[fieldName] === undefined) return null
              return {
                name: fieldName,
                label: fieldDef.string || fieldName,
                value: record[fieldName],
                type: fieldDef.type || 'string',
                widget: fieldDef.widget,
                selection: fieldDef.selection,
              }
            })
            .filter(Boolean) as ModelCardField[]

          const badge = badgeField && record[badgeField]
            ? {
                label: fields[badgeField]?.selection?.find(
                  (s: any[]) => s[0] === record[badgeField]
                )?.[1] || record[badgeField],
              }
            : undefined

          return (
            <ModelCard
              key={record.id}
              title={titleValue}
              image={imageField ? record[imageField] : undefined}
              imageLayout={imageLayout}
              fields={mcFields}
              badge={badge}
              onClick={() => onNavigate?.('form', record.id)}
            />
          )
        })}
      </div>

      {/* Load More */}
      {hasMore && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {t('base.view.load_more')} ({records.length} / {total})
          </Button>
        </div>
      )}
    </div>
  )
}
