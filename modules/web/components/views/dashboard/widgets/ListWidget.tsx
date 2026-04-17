import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { modelToEndpoint } from '@/lib/utils'
import { DomainEngine } from '@/lib/domain'
import type { ListDashboardWidget } from '@/types/view.types'
import type { Domain } from '@/lib/domain'

interface ListWidgetProps {
  widget: ListDashboardWidget
  domain: Domain
  token: string
  refreshKey: number
}

export const ListWidget: React.FC<ListWidgetProps> = ({ widget, domain, token, refreshKey }) => {
  const { t } = useTranslation()
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const endpoint = modelToEndpoint(widget.model)

    const params = new URLSearchParams({
      limit: String(widget.limit || 5),
      fields: widget.fields.join(','),
    })
    if (widget.orderBy) params.set('sort', widget.orderBy.join(','))
    if (!DomainEngine.isEmpty(domain)) {
      params.set('domain', DomainEngine.toQueryParam(domain))
    }

    setLoading(true)
    fetch(`/api/v1/${endpoint}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(json => { if (!cancelled) setRows(json.data || []) })
      .catch(() => { if (!cancelled) setRows([]) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [widget.model, widget.fields.join(','), widget.limit, widget.orderBy?.join(','),
      JSON.stringify(domain), token, refreshKey])

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{t(widget.title || 'Records')}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0 overflow-auto">
        {loading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: widget.limit || 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground text-sm">No records</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {widget.fields.map(field => (
                  <TableHead key={field} className="text-xs">
                    {formatHeader(field)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, i) => (
                <TableRow key={row.id || i}>
                  {widget.fields.map(field => (
                    <TableCell key={field} className="text-sm py-2">
                      {renderCellValue(row[field], field)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function formatHeader(field: string): string {
  return field
    .replace(/Id$/, '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, s => s.toUpperCase())
    .trim()
}

function renderCellValue(value: any, field: string) {
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>
  if (typeof value === 'object' && value.name) return value.name
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (field === 'status' || field === 'state' || field === 'type') {
    return <Badge variant="outline" className="text-xs">{String(value)}</Badge>
  }
  return String(value)
}
