import React, { useState, useEffect, useCallback } from 'react'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { modelToEndpoint } from '@/lib/utils'
import { Plus, Trash2 } from 'lucide-react'

interface ColumnDef {
  type: string
  string: string
  width?: number
  required?: boolean
  readonly?: boolean
}

interface One2ManyFieldProps {
  name: string
  label: string
  value?: any[]
  onChange?: (value: any[]) => void
  readonly?: boolean
  token: string
  relation?: string
  foreignKey?: string
  columns?: Record<string, ColumnDef>
  parentId?: string
  compute?: Record<string, string>
  totals?: Record<string, { sum: string }>
  onTotalsChange?: (totals: Record<string, number>) => void
}

/**
 * Safely evaluates a formula string against a line's field values.
 * Formulas are defined in the view definition (model/module level).
 * E.g. '(quantity || 0) * (unitPrice || 0) * (1 - (discount || 0) / 100)'
 */
function evalFormula(formula: string, context: Record<string, any>): number {
  try {
    const fn = new Function(...Object.keys(context), `return ${formula}`)
    const result = fn(...Object.values(context))
    return typeof result === 'number' && isFinite(result) ? Math.round(result * 100) / 100 : 0
  } catch {
    return 0
  }
}

/** Apply compute formulas to a line, returning a new line with computed fields */
function applyCompute(line: any, compute: Record<string, string>): any {
  const computed = { ...line }
  // Evaluate formulas in order (subtotal first, then taxAmount uses subtotal, etc.)
  for (const [field, formula] of Object.entries(compute)) {
    computed[field] = evalFormula(formula, computed)
  }
  return computed
}

/** Aggregate totals from lines based on totals definition */
function aggregateTotals(lines: any[], totalsDef: Record<string, { sum: string }>): Record<string, number> {
  const result: Record<string, number> = {}
  for (const [parentField, def] of Object.entries(totalsDef)) {
    let sum = 0
    for (const line of lines) {
      sum += parseFloat(line[def.sum]) || 0
    }
    result[parentField] = Math.round(sum * 100) / 100
  }
  return result
}

export const One2ManyField: React.FC<One2ManyFieldProps> = ({
  name,
  label,
  value,
  onChange,
  readonly = false,
  token,
  relation,
  foreignKey,
  columns,
  parentId,
  compute,
  totals: totalsDef,
  onTotalsChange,
}) => {
  const [lines, setLines] = useState<any[]>([])
  const [loaded, setLoaded] = useState(false)

  const colEntries = columns ? Object.entries(columns) : []

  const createEmptyLine = useCallback(() => {
    const line: any = { _id: `new_${Date.now()}_${Math.random()}` }
    for (const [colName, colDef] of colEntries) {
      const isNumeric = ['decimal', 'numeric', 'float', 'double', 'integer', 'number', 'money'].includes(colDef.type)
      line[colName] = isNumeric ? 0 : ''
    }
    return line
  }, [colEntries])

  // Apply compute formulas if defined, then emit totals
  const processLines = useCallback((rawLines: any[]): any[] => {
    let processed = rawLines
    if (compute) {
      processed = rawLines.map(line => applyCompute(line, compute))
    }
    if (totalsDef && onTotalsChange) {
      onTotalsChange(aggregateTotals(processed, totalsDef))
    }
    return processed
  }, [compute, totalsDef, onTotalsChange])

  // Fetch existing lines when editing an existing record
  useEffect(() => {
    if (parentId && relation && foreignKey && !loaded) {
      fetchLines()
    } else if (!parentId && !loaded) {
      setLoaded(true)
    }
  }, [parentId, relation, foreignKey])

  // Sync from parent value prop (e.g. when form resets)
  useEffect(() => {
    if (value && Array.isArray(value) && value.length > 0 && !loaded) {
      const processed = processLines(value)
      setLines(processed)
      setLoaded(true)
    }
  }, [value])

  const fetchLines = async () => {
    if (!relation || !foreignKey || !parentId) return
    try {
      const endpoint = modelToEndpoint(relation)
      const domain = JSON.stringify([[foreignKey, '=', parentId]])
      const response = await fetch(
        `http://localhost:3000/api/data/${endpoint}?domain=${encodeURIComponent(domain)}&limit=200&orderBy=sequence`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      if (response.ok) {
        const result = await response.json()
        const processed = processLines(result.data || [])
        setLines(processed)
        onChange?.(processed)
      }
    } catch (error) {
      console.error('Failed to fetch lines:', error)
    } finally {
      setLoaded(true)
    }
  }

  const updateLines = useCallback((newLines: any[]) => {
    const processed = processLines(newLines)
    setLines(processed)
    onChange?.(processed)
  }, [onChange, processLines])

  const handleCellChange = (index: number, field: string, rawValue: any) => {
    const newLines = [...lines]
    const colDef = columns?.[field]
    const isNumeric = colDef && ['decimal', 'numeric', 'float', 'double', 'integer', 'number', 'money'].includes(colDef.type)
    const val = isNumeric ? (parseFloat(rawValue) || 0) : rawValue
    newLines[index] = { ...newLines[index], [field]: val }
    updateLines(newLines)
  }

  const addLine = () => {
    updateLines([...lines, createEmptyLine()])
  }

  const removeLine = (index: number) => {
    updateLines(lines.filter((_, i) => i !== index))
  }

  const renderCellInput = (line: any, index: number, colName: string, colDef: ColumnDef) => {
    const val = line[colName]
    const isColReadonly = readonly || colDef.readonly

    if (isColReadonly) {
      if (['decimal', 'numeric', 'float', 'integer', 'number', 'money'].includes(colDef.type)) {
        return <span className="text-sm tabular-nums">{(parseFloat(val) || 0).toFixed(2)}</span>
      }
      return <span className="text-sm">{val ?? ''}</span>
    }

    switch (colDef.type) {
      case 'integer':
        return (
          <Input
            type="number"
            value={val ?? ''}
            onChange={e => handleCellChange(index, colName, e.target.value)}
            step={1}
            className="h-8 text-sm"
            style={{ width: colDef.width ? `${colDef.width}px` : undefined }}
          />
        )
      case 'decimal':
      case 'numeric':
      case 'float':
      case 'number':
      case 'money':
        return (
          <Input
            type="number"
            value={val ?? ''}
            onChange={e => handleCellChange(index, colName, e.target.value)}
            step={0.01}
            className="h-8 text-sm"
            style={{ width: colDef.width ? `${colDef.width}px` : undefined }}
          />
        )
      case 'text':
        return (
          <Input
            value={val ?? ''}
            onChange={e => handleCellChange(index, colName, e.target.value)}
            className="h-8 text-sm"
            style={{ width: colDef.width ? `${colDef.width}px` : undefined }}
          />
        )
      default:
        return (
          <Input
            value={val ?? ''}
            onChange={e => handleCellChange(index, colName, e.target.value)}
            className="h-8 text-sm"
            required={colDef.required}
            style={{ width: colDef.width ? `${colDef.width}px` : undefined }}
          />
        )
    }
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 text-center">#</TableHead>
              {colEntries.map(([colName, colDef]) => (
                <TableHead
                  key={colName}
                  style={{ width: colDef.width ? `${colDef.width}px` : undefined }}
                >
                  {colDef.string}
                </TableHead>
              ))}
              {!readonly && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 && (
              <TableRow>
                <TableCell colSpan={colEntries.length + 2} className="text-center text-muted-foreground py-6">
                  No lines yet. {!readonly && 'Click "Add a line" to start.'}
                </TableCell>
              </TableRow>
            )}
            {lines.map((line, index) => (
              <TableRow key={line.id || line._id || index}>
                <TableCell className="text-center text-muted-foreground text-xs">
                  {index + 1}
                </TableCell>
                {colEntries.map(([colName, colDef]) => (
                  <TableCell key={colName} className="py-1">
                    {renderCellInput(line, index, colName, colDef)}
                  </TableCell>
                ))}
                {!readonly && (
                  <TableCell className="py-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => removeLine(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!readonly && (
          <div className="p-2 border-t">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={addLine}
              className="text-primary"
            >
              <Plus className="h-4 w-4 me-1" />
              Add a line
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
