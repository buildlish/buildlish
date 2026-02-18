import React, { useState, useEffect, useCallback } from 'react'
import { ListView } from './ListView'
import { FormView } from './FormView'
import { KanbanView } from './KanbanView'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { AlertCircle, AlertTriangle } from 'lucide-react'

interface ViewRendererProps {
  model: string
  viewType: string
  viewId?: string
  token: string
  onViewChange?: (info: { viewType: string; recordId?: string }) => void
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

interface NavigationState {
  activeView: 'list' | 'form' | 'kanban'
  recordId?: string
  formMode?: 'create' | 'edit' | 'view'
}

export const ViewRenderer: React.FC<ViewRendererProps> = ({ model, viewType, viewId, token, onViewChange }) => {
  const [viewDef, setViewDef] = useState<ViewDefinition | null>(null)
  const [formViewDef, setFormViewDef] = useState<ViewDefinition | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nav, setNav] = useState<NavigationState>({
    activeView: viewType as any || 'list'
  })

  // Reset navigation and cached form view when model changes
  useEffect(() => {
    setNav({ activeView: viewType as any || 'list' })
    setFormViewDef(null)
  }, [model, viewType])

  useEffect(() => {
    const fetchViewDefinition = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch(`http://localhost:3000/api/views/${model}/${viewType}`, {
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
        setError(err instanceof Error ? err.message : 'Failed to load view')
      } finally {
        setLoading(false)
      }
    }

    if (model && viewType) {
      fetchViewDefinition()
    }
  }, [model, viewType, viewId, token])

  // Fetch form view definition when navigating to form
  useEffect(() => {
    if (nav.activeView !== 'form' || formViewDef) return

    const fetchFormView = async () => {
      try {
        const response = await fetch(`http://localhost:3000/api/views/${model}/form`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })
        if (response.ok) {
          const result = await response.json()
          if (result.success && result.data) {
            setFormViewDef(result.data)
          }
        }
      } catch (err) {
        console.error('Error fetching form view:', err)
      }
    }

    fetchFormView()
  }, [nav.activeView, model, token])

  const handleNavigate = useCallback((target: 'list' | 'form', recordId?: string, mode?: 'create' | 'edit' | 'view') => {
    setNav({ activeView: target, recordId, formMode: mode })
    onViewChange?.({ viewType: target, recordId })
  }, [onViewChange])

  const handleBack = useCallback(() => {
    setNav({ activeView: viewType as any || 'list' })
    onViewChange?.({ viewType: viewType || 'list' })
  }, [viewType, onViewChange])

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
            <p className="font-medium text-destructive">Error</p>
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
            <p className="font-medium">Warning</p>
            <p className="text-sm text-muted-foreground">
              No view definition found for {model}.{viewType}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // If navigated to form view from list
  if (nav.activeView === 'form' && viewDef.type === 'list') {
    const formDef = formViewDef || viewDef
    return (
      <FormView
        definition={formDef}
        token={token}
        recordId={nav.recordId}
        mode={nav.formMode}
        onBack={handleBack}
      />
    )
  }

  switch (viewDef.type) {
    case 'list':
      return (
        <ListView
          definition={viewDef}
          token={token}
          onNavigate={handleNavigate}
        />
      )
    case 'form':
      return <FormView definition={viewDef} token={token} onBack={handleBack} />
    case 'kanban':
      return <KanbanView definition={viewDef} token={token} />
    default:
      return (
        <Card>
          <CardContent className="p-8">
            <h2 className="text-2xl font-semibold mb-2">{viewDef.name}</h2>
            <p className="text-muted-foreground">
              View type &quot;{viewDef.type}&quot; is not yet implemented
            </p>
          </CardContent>
        </Card>
      )
  }
}
