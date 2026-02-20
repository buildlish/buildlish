import React, { useState, useEffect, useCallback } from 'react'
import { useNavigationStore } from '@/stores/navigation'
import { ViewPage } from './ViewPage'
import { ListView } from './list/ListView'
import { FormView } from './form/FormView'
import { KanbanView } from './kanban/KanbanView'
import { ReportView } from './report/ReportView'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertCircle, AlertTriangle, List, Columns3, LayoutGrid, Calendar, ClipboardList } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface ViewRendererProps {
  model: string
  viewType: string
  viewId?: string
  token: string
}

interface ViewDefinition {
  id: string
  name: string
  type: string
  model: string
  fields: any
  filters?: any[]
  search?: boolean
  create?: boolean
  edit?: boolean
  delete?: boolean
  orderBy?: string[]
  limit?: number
}

const VIEW_TYPE_ICONS: Record<string, React.ReactNode> = {
  list: <List className="h-4 w-4" />,
  kanban: <Columns3 className="h-4 w-4" />,
  calendar: <Calendar className="h-4 w-4" />,
  dashboard: <LayoutGrid className="h-4 w-4" />,
  report: <ClipboardList className="h-4 w-4" />,
}

export const ViewRenderer: React.FC<ViewRendererProps> = ({ model, viewType, viewId, token }) => {
  const { t } = useTranslation()

  const VIEW_TYPE_LABELS: Record<string, string> = {
    list: t('base.view.list'),
    kanban: t('base.view.kanban'),
    calendar: t('base.view.calendar'),
    dashboard: t('base.view.dashboard'),
    report: t('base.view.report') || 'Report',
  }

  const [viewDef, setViewDef] = useState<ViewDefinition | null>(null)
  const [formViewDef, setFormViewDef] = useState<ViewDefinition | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // View type switching
  const [availableViewTypes, setAvailableViewTypes] = useState<string[]>([])
  const [activeViewType, setActiveViewType] = useState(viewType)
  const [viewDefCache, setViewDefCache] = useState<Record<string, ViewDefinition>>({})

  const navViewType = useNavigationStore((s) => s.viewType)
  const navRecordId = useNavigationStore((s) => s.recordId)
  const navigateToForm = useNavigationStore((s) => s.navigateToForm)
  const navigateToList = useNavigationStore((s) => s.navigateToList)

  // Reset when model changes
  useEffect(() => {
    setFormViewDef(null)
    setViewDefCache({})
    setAvailableViewTypes([])
    setActiveViewType(viewType)
  }, [model, viewType])

  // Fetch view definition + discover available view types
  useEffect(() => {
    const fetchViewData = async () => {
      try {
        setLoading(true)
        setError(null)

        const allViewsResp = await fetch(`/api/views?model=${encodeURIComponent(model)}&is_active=true&limit=50`, {
          headers: { 'Authorization': `Bearer ${token}` },
        })

        if (allViewsResp.ok) {
          const allResult = await allViewsResp.json()
          const viewRecords = allResult.data || []
          const types = new Set<string>()
          for (const v of viewRecords) {
            const vt = v.type || v.definition?.type
            if (vt && vt !== 'form') types.add(vt)
          }
          setAvailableViewTypes(Array.from(types))

          const cache: Record<string, ViewDefinition> = {}
          for (const v of viewRecords) {
            const def = v.definition || v
            const vt = v.type || def.type
            if (vt && !cache[vt]) cache[vt] = def
          }
          setViewDefCache(cache)
        }

        const targetType = activeViewType || viewType
        const response = await fetch(`/api/views/${model}/${targetType}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })

        if (!response.ok) {
          throw new Error(`Failed to fetch view definition: ${response.statusText}`)
        }

        const result = await response.json()
        if (result.success && result.data) {
          setViewDef(result.data)
        } else {
          throw new Error('Invalid view definition response')
        }
      } catch (err) {
        console.error('Error fetching view definition:', err)
        setError(err instanceof Error ? err.message : t('base.view.failed_load'))
      } finally {
        setLoading(false)
      }
    }

    if (model && viewType) {
      fetchViewData()
    }
  }, [model, viewType, viewId, token])

  // Switch view type
  const switchViewType = useCallback(async (newType: string) => {
    if (newType === activeViewType) return
    setActiveViewType(newType)

    if (viewDefCache[newType]) {
      setViewDef(viewDefCache[newType])
      return
    }

    try {
      setLoading(true)
      const response = await fetch(`/api/views/${model}/${newType}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      })
      if (response.ok) {
        const result = await response.json()
        if (result.success && result.data) {
          setViewDef(result.data)
          setViewDefCache(prev => ({ ...prev, [newType]: result.data }))
        }
      }
    } catch (err) {
      console.error('Error switching view type:', err)
    } finally {
      setLoading(false)
    }
  }, [activeViewType, viewDefCache, model, token])

  // Fetch form view definition when navigating to form
  useEffect(() => {
    if (navViewType !== 'form' || formViewDef) return
    const fetchFormView = async () => {
      try {
        const response = await fetch(`/api/views/${model}/form`, {
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        })
        if (response.ok) {
          const result = await response.json()
          if (result.success && result.data) setFormViewDef(result.data)
        }
      } catch (err) {
        console.error('Error fetching form view:', err)
      }
    }
    fetchFormView()
  }, [navViewType, model, token])

  const handleNavigate = useCallback((target: 'list' | 'form', recordId?: string) => {
    if (target === 'form') navigateToForm(recordId)
    else navigateToList()
  }, [navigateToForm, navigateToList])

  const handleBack = useCallback(() => {
    navigateToList()
  }, [navigateToList])

  // View type switcher
  const renderViewTypeSwitcher = () => {
    if (availableViewTypes.length <= 1) return null
    return (
      <div className="flex items-center border rounded-lg p-0.5 gap-0.5">
        {availableViewTypes.map(type => (
          <Button
            key={type}
            variant={activeViewType === type ? 'default' : 'ghost'}
            size="sm"
            className="h-7 px-2.5 gap-1.5"
            onClick={() => switchViewType(type)}
            title={VIEW_TYPE_LABELS[type] || type}
          >
            {VIEW_TYPE_ICONS[type] || null}
            <span className="text-xs hidden sm:inline">{VIEW_TYPE_LABELS[type] || type}</span>
          </Button>
        ))}
      </div>
    )
  }

  // --- Render states ---

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="flex items-center gap-3 p-4">
          <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
          <div>
            <p className="font-medium text-destructive">{t('base.view.error')}</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!viewDef) {
    return (
      <Card className="border-yellow-500/50">
        <CardContent className="flex items-center gap-3 p-4">
          <AlertTriangle className="h-5 w-5 text-yellow-500 shrink-0" />
          <div>
            <p className="font-medium">{t('base.view.warning')}</p>
            <p className="text-sm text-muted-foreground">
              {t('base.view.no_definition', { model, type: viewType })}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Form navigation from list or kanban
  if (navViewType === 'form' && (viewDef.type === 'list' || viewDef.type === 'kanban')) {
    const formDef = formViewDef || viewDef
    return (
      <FormView
        definition={formDef}
        token={token}
        recordId={navRecordId}
        mode={navRecordId ? 'view' : 'create'}
        onBack={handleBack}
      />
    )
  }

  const switcher = renderViewTypeSwitcher()

  // --- Render views inside ViewPage ---

  switch (viewDef.type) {
    case 'list':
      return (
        <ViewPage title={viewDef.name} topBarActions={switcher}>
          <ListView
            definition={viewDef}
            token={token}
            onNavigate={handleNavigate}
          />
        </ViewPage>
      )

    case 'kanban':
      return (
        <ViewPage
          title={viewDef.name}
          fillHeight
          topBarActions={switcher}
        >
          <KanbanView
            definition={viewDef}
            token={token}
            onNavigate={handleNavigate}
          />
        </ViewPage>
      )

    case 'form':
      return <FormView definition={viewDef} token={token} onBack={handleBack} />

    case 'report':
      return (
        <ViewPage title={viewDef.name} topBarActions={switcher}>
          <ReportView
            definition={viewDef}
            token={token}
          />
        </ViewPage>
      )

    default:
      return (
        <ViewPage title={viewDef.name}>
          <Card>
            <CardContent className="p-8">
              <p className="text-muted-foreground">
                {t('base.view.not_implemented', { type: viewDef.type })}
              </p>
            </CardContent>
          </Card>
        </ViewPage>
      )
  }
}
