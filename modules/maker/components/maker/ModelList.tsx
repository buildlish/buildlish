import React, { useEffect, useState } from 'react'
import { Plus, Pencil, Power, PowerOff, Trash2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { useMakerStore, createNewModel } from '../../hooks/useMakerStore'
import { toast } from 'sonner'

interface ModelListProps {
  token: string
}

export function ModelList({ token }: ModelListProps) {
  const models = useMakerStore((s) => s.models)
  const setModels = useMakerStore((s) => s.setModels)
  const modelsLoading = useMakerStore((s) => s.modelsLoading)
  const setModelsLoading = useMakerStore((s) => s.setModelsLoading)
  const setCurrentModel = useMakerStore((s) => s.setCurrentModel)
  const setActiveTab = useMakerStore((s) => s.setActiveTab)

  const fetchModels = async () => {
    setModelsLoading(true)
    try {
      const res = await fetch('/api/maker/models', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setModels(data.data || [])
      }
    } catch (err) {
      toast.error('Failed to load models')
    } finally {
      setModelsLoading(false)
    }
  }

  useEffect(() => {
    fetchModels()
  }, [])

  const handleCreate = () => {
    setCurrentModel(createNewModel())
    setActiveTab('model-editor')
  }

  const handleEdit = (model: any) => {
    setCurrentModel(model)
    setActiveTab('model-editor')
  }

  const handleActivate = async (model: any) => {
    try {
      const res = await fetch(`/api/maker/models/${model.id}/activate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success(`Model "${model.name}" activated`)
        fetchModels()
      } else {
        toast.error(data.error || 'Failed to activate')
      }
    } catch {
      toast.error('Failed to activate model')
    }
  }

  const handleDeactivate = async (model: any) => {
    try {
      const res = await fetch(`/api/maker/models/${model.id}/deactivate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success(`Model "${model.name}" deactivated`)
        fetchModels()
      } else {
        toast.error(data.error || 'Failed to deactivate')
      }
    } catch {
      toast.error('Failed to deactivate model')
    }
  }

  const handleGenerateViews = async (model: any) => {
    try {
      const res = await fetch(`/api/maker/models/${model.id}/generate-views`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Views generated successfully')
      } else {
        toast.error(data.error || 'Failed to generate views')
      }
    } catch {
      toast.error('Failed to generate views')
    }
  }

  const statusColor = (status: string) => {
    switch (status) {
      case 'active': return 'default'
      case 'draft': return 'secondary'
      case 'error': return 'destructive'
      default: return 'outline'
    }
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Maker Models</h2>
          <p className="text-sm text-muted-foreground">Create and manage dynamic models</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchModels} disabled={modelsLoading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${modelsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-1" />
            New Model
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Fields</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.map((model) => (
                <TableRow key={model.id}>
                  <TableCell className="font-medium">{model.name}</TableCell>
                  <TableCell className="font-mono text-xs">{model.tableName}</TableCell>
                  <TableCell className="font-mono text-xs">{model.className}</TableCell>
                  <TableCell>
                    {model.schema ? Object.keys(model.schema).filter((k) => k !== 'id').length : 0}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusColor(model.status) as any}>{model.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(model)} title="Edit">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {model.status === 'draft' || model.status === 'inactive' || model.status === 'error' ? (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleActivate(model)} title="Activate">
                          <Power className="h-3.5 w-3.5 text-green-600" />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDeactivate(model)} title="Deactivate">
                          <PowerOff className="h-3.5 w-3.5 text-orange-500" />
                        </Button>
                      )}
                      {model.status === 'active' && (
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleGenerateViews(model)}>
                          Views
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {models.length === 0 && !modelsLoading && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No models yet. Click "New Model" to create one.
                  </TableCell>
                </TableRow>
              )}
              {modelsLoading && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Loading...
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
