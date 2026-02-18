import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Plus, Eye, Pencil } from 'lucide-react'
import { useRecordActions } from '@/hooks/useRecordActions'
import { RecordActions } from './RecordActions'

interface KanbanViewProps {
  definition: any
  token: string
}

interface KanbanCard {
  id: string
  [key: string]: any
}

interface KanbanColumn {
  id: string
  title: string
  cards: KanbanCard[]
  color?: string
}

export const KanbanView: React.FC<KanbanViewProps> = ({ definition, token }) => {
  const [columns, setColumns] = useState<KanbanColumn[]>([])
  const [loading, setLoading] = useState(true)
  const [draggedCard, setDraggedCard] = useState<KanbanCard | null>(null)
  const [draggedFromColumn, setDraggedFromColumn] = useState<string | null>(null)
  const [_showCreateModal, setShowCreateModal] = useState(false)
  const [_selectedColumn, setSelectedColumn] = useState<string | null>(null)

  // Fetch bound actions from Action model (DB-driven)
  const { actions: boundActions, executeAction, isLoading: isActionLoading } = useRecordActions(
    definition.model, 'kanban', token, () => fetchData()
  )

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const response = await fetch(
        `http://localhost:3000/api/data/${definition.model}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      if (response.ok) {
        const result = await response.json()
        organizeDataIntoColumns(result.data || [])
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const organizeDataIntoColumns = (data: any[]) => {
    const groupByField = definition.groupBy || 'status'
    const columnField = definition.fields[groupByField]

    if (!columnField || !columnField.selection) {
      setColumns([{
        id: 'all',
        title: 'All Items',
        cards: data
      }])
      return
    }

    const columnMap = new Map<string, KanbanColumn>()

    columnField.selection.forEach((option: any[]) => {
      columnMap.set(option[0], {
        id: option[0],
        title: option[1],
        cards: [],
      })
    })

    data.forEach(item => {
      const columnId = item[groupByField]
      if (columnMap.has(columnId)) {
        columnMap.get(columnId)!.cards.push(item)
      }
    })

    setColumns(Array.from(columnMap.values()))
  }

  const handleDragStart = (card: KanbanCard, columnId: string) => {
    setDraggedCard(card)
    setDraggedFromColumn(columnId)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = async (e: React.DragEvent, targetColumnId: string) => {
    e.preventDefault()

    if (!draggedCard || !draggedFromColumn || draggedFromColumn === targetColumnId) {
      return
    }

    const newColumns = columns.map(column => {
      if (column.id === draggedFromColumn) {
        return {
          ...column,
          cards: column.cards.filter(card => card.id !== draggedCard.id)
        }
      }
      if (column.id === targetColumnId) {
        return {
          ...column,
          cards: [...column.cards, { ...draggedCard, [definition.groupBy || 'status']: targetColumnId }]
        }
      }
      return column
    })

    setColumns(newColumns)

    try {
      await fetch(`http://localhost:3000/api/data/${definition.model}/${draggedCard.id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          [definition.groupBy || 'status']: targetColumnId
        }),
      })
    } catch (error) {
      console.error('Error updating card:', error)
      fetchData()
    }

    setDraggedCard(null)
    setDraggedFromColumn(null)
  }

  const renderCardField = (card: KanbanCard, fieldName: string, fieldDef: any) => {
    const value = card[fieldName]
    if (value === null || value === undefined) return null

    switch (fieldDef.type) {
      case 'datetime':
        return new Date(value).toLocaleDateString()
      case 'boolean':
        return value ? '✓' : '✗'
      case 'selection': {
        const option = fieldDef.selection?.find((s: any[]) => s[0] === value)
        if (fieldDef.widget === 'badge') {
          return <Badge variant="secondary">{option?.[1] || value}</Badge>
        }
        return option?.[1] || value
      }
      default:
        return value
    }
  }

  const renderCard = (card: KanbanCard, columnId: string) => {
    const displayFields = definition.cardFields || Object.keys(definition.fields).slice(0, 4)

    return (
      <Card
        key={card.id}
        draggable
        onDragStart={() => handleDragStart(card, columnId)}
        className="mb-3 cursor-move hover:shadow-md transition-shadow"
      >
        <CardContent className="p-4">
          {displayFields.map((fieldName: string) => {
            const fieldDef = definition.fields[fieldName]
            if (!fieldDef) return null

            const value = renderCardField(card, fieldName, fieldDef)
            if (!value) return null

            return (
              <div key={fieldName} className="mb-1.5 last:mb-0">
                {fieldDef.showLabel !== false && (
                  <span className="text-xs text-muted-foreground">{fieldDef.string}: </span>
                )}
                <span className={`text-sm ${fieldName === definition.titleField ? 'font-semibold' : ''}`}>
                  {value}
                </span>
              </div>
            )
          })}

          {(definition.showActions || boundActions.length > 0) && (
            <div className="mt-3 pt-3 border-t flex flex-wrap justify-end gap-1">
              <RecordActions
                record={card}
                actions={boundActions}
                onExecute={executeAction}
                isLoading={isActionLoading}
                size="sm"
                className="flex-wrap"
              />
              {definition.showActions && (
                <>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="w-80 space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{definition.name}</h1>
        {definition.create && (
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4" />
            Add Card
          </Button>
        )}
      </div>

      {/* Kanban Board */}
      <ScrollArea className="w-full">
        <div className="flex gap-4 pb-4">
          {columns.map(column => (
            <div
              key={column.id}
              className="flex-shrink-0 w-80 rounded-lg bg-muted/50 border p-4"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, column.id)}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm">{column.title}</h3>
                <Badge variant="secondary" className="text-xs">
                  {column.cards.length}
                </Badge>
              </div>

              <div className="min-h-[200px]">
                {column.cards.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    <p className="text-sm">No items</p>
                    <p className="text-xs mt-1">Drag cards here</p>
                  </div>
                ) : (
                  column.cards.map(card => renderCard(card, column.id))
                )}
              </div>

              {definition.create && (
                <Button
                  variant="ghost"
                  className="w-full mt-2"
                  size="sm"
                  onClick={() => {
                    setSelectedColumn(column.id)
                    setShowCreateModal(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add Card
                </Button>
              )}
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  )
}
