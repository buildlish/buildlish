import React, { useState, useCallback, useRef } from 'react'
import { cn, modelToEndpoint } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'
import {
  Upload,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  FileUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'

interface ModelField {
  field: string
  type: string
  required: boolean
  relation?: string
}

interface FieldMapping {
  sourceColumn: string
  targetField: string
  type?: string
  relation?: string
}

interface ImportError {
  row: number
  field: string
  message: string
}

interface PreviewData {
  headers: string[]
  sampleRows: any[][]
  totalRows: number
  autoMappings: Record<string, { field: string; type: string; relation?: string }>
  modelFields: ModelField[]
}

interface ImportResult {
  imported: number
  total: number
  skipped: number
  errors: ImportError[]
}

interface ImportViewProps {
  model: string
  token: string
  onComplete?: () => void
  onClose?: () => void
}

type Step = 'upload' | 'map' | 'result'

export const ImportView: React.FC<ImportViewProps> = ({ model, token, onComplete, onClose }) => {
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [mappings, setMappings] = useState<Record<string, string>>({})
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const modelEndpoint = modelToEndpoint(model)

  // Step 1: Upload & preview
  const handleFileSelect = useCallback(async (selectedFile: File) => {
    const ext = selectedFile.name.split('.').pop()?.toLowerCase()
    if (!ext || !['xlsx', 'csv'].includes(ext)) {
      toast.error(t('base.import.invalid_format'))
      return
    }

    setFile(selectedFile)
    setLoading(true)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)

      const response = await fetch(
        `/api/v1/${modelEndpoint}/import/preview`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      )

      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || `Preview failed: ${response.statusText}`)
      }

      const json = await response.json()
      const data = json.data as PreviewData
      setPreview(data)

      // Initialize mappings from auto-detected ones
      const auto: Record<string, string> = {}
      for (const [header, mapping] of Object.entries(data.autoMappings)) {
        auto[header] = mapping.field
      }
      setMappings(auto)

      setStep('map')
    } catch (error: any) {
      toast.error(error.message || t('base.import.preview_failed'))
      setFile(null)
    } finally {
      setLoading(false)
    }
  }, [modelEndpoint, token])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) handleFileSelect(droppedFile)
  }, [handleFileSelect])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) handleFileSelect(selectedFile)
  }

  // Step 2: Map columns
  const handleMappingChange = (header: string, field: string) => {
    setMappings(prev => {
      const next = { ...prev }
      if (field === '__skip__') {
        delete next[header]
      } else {
        next[header] = field
      }
      return next
    })
  }

  const mappedCount = Object.keys(mappings).length
  const requiredFields = preview?.modelFields.filter(f => f.required) || []
  const mappedFields = new Set(Object.values(mappings))
  const missingRequired = requiredFields.filter(f => !mappedFields.has(f.field))

  // Step 3: Execute import
  const handleImport = useCallback(async () => {
    if (!file || !preview) return

    const fieldMappings: FieldMapping[] = Object.entries(mappings).map(([sourceColumn, targetField]) => {
      const modelField = preview.modelFields.find(f => f.field === targetField)
      return {
        sourceColumn,
        targetField,
        type: modelField?.type,
        relation: modelField?.relation,
      }
    })

    setLoading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('mappings', JSON.stringify(fieldMappings))

      const response = await fetch(
        `/api/v1/${modelEndpoint}/import/execute`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      )

      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || `Import failed: ${response.statusText}`)
      }

      const json = await response.json()
      setResult(json.data as ImportResult)
      setStep('result')

      if (json.data.imported > 0) {
        toast.success(t('base.import.import_success', { count: String(json.data.imported) }))
        onComplete?.()
      }
    } catch (error: any) {
      toast.error(error.message || t('base.import.import_failed'))
    } finally {
      setLoading(false)
    }
  }, [file, preview, mappings, modelEndpoint, token, onComplete])

  const handleReset = () => {
    setStep('upload')
    setFile(null)
    setPreview(null)
    setMappings({})
    setResult(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="space-y-4">
      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-4">
        <StepBadge num={1} label={t('base.import.upload')} active={step === 'upload'} done={step !== 'upload'} />
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <StepBadge num={2} label={t('base.import.map_columns')} active={step === 'map'} done={step === 'result'} />
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <StepBadge num={3} label={t('base.import.results')} active={step === 'result'} done={false} />
      </div>

      {/* Step 1: Upload */}
      {step === 'upload' && (
        <Card>
          <CardContent className="pt-6">
            <div
              className={cn(
                'border-2 border-dashed rounded-lg p-12 text-center transition-colors cursor-pointer',
                dragOver ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
              )}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={handleInputChange}
              />
              {loading ? (
                <div className="space-y-3">
                  <Loader2 className="h-12 w-12 mx-auto text-primary animate-spin" />
                  <p className="text-sm text-muted-foreground">{t('base.import.analyzing')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <FileUp className="h-12 w-12 mx-auto text-muted-foreground/50" />
                  <div>
                    <p className="font-medium">{t('base.import.drop_hint')}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t('base.import.supported_formats')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Map Columns */}
      {step === 'map' && preview && (
        <>
          {/* File info */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{file?.name}</span>
              <Badge variant="secondary">{preview.totalRows}</Badge>
              <Badge variant="outline">{preview.headers.length}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={mappedCount > 0 ? 'default' : 'secondary'}>
                {t('base.import.mapped', { count: String(mappedCount) })}
              </Badge>
            </div>
          </div>

          {/* Missing required fields warning */}
          {missingRequired.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t('base.import.missing_required')}</AlertTitle>
              <AlertDescription>
                {missingRequired.map(f => f.field).join(', ')}
              </AlertDescription>
            </Alert>
          )}

          {/* Mapping table */}
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[200px]">{t('base.import.source_column')}</TableHead>
                    <TableHead>{t('base.import.target_field')}</TableHead>
                    <TableHead className="w-[100px]">{t('base.field.type')}</TableHead>
                    <TableHead className="w-[200px]">{t('base.import.sample_values')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.headers.map((header, idx) => {
                    const mapped = mappings[header]
                    const modelField = preview.modelFields.find(f => f.field === mapped)
                    const samples = preview.sampleRows
                      .map(row => row[idx])
                      .filter(v => v !== null && v !== undefined && v !== '')
                      .slice(0, 3)

                    return (
                      <TableRow key={header}>
                        <TableCell className="font-medium">{header}</TableCell>
                        <TableCell>
                          <Select
                            value={mapped || '__skip__'}
                            onValueChange={(val) => handleMappingChange(header, val)}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__skip__">
                                <span className="text-muted-foreground">{t('base.import.skip')}</span>
                              </SelectItem>
                              {preview.modelFields.map(field => (
                                <SelectItem key={field.field} value={field.field}>
                                  {field.field}
                                  {field.required && ' *'}
                                  {field.relation && ` (→ ${field.relation})`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {modelField && (
                            <Badge variant="outline" className="text-xs">
                              {modelField.relation ? 'relation' : modelField.type}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground truncate max-w-[200px]">
                          {samples.join(', ')}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Preview of mapped data */}
          {preview.sampleRows.length > 0 && mappedCount > 0 && (
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm font-medium mb-2">{t('base.import.preview_rows', { count: String(Math.min(preview.sampleRows.length, 3)) })}</p>
                <div className="overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {Object.entries(mappings).map(([header, field]) => (
                          <TableHead key={header} className="text-xs whitespace-nowrap">{field}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.sampleRows.slice(0, 3).map((row, rowIdx) => (
                        <TableRow key={rowIdx}>
                          {Object.keys(mappings).map(header => {
                            const colIdx = preview.headers.indexOf(header)
                            return (
                              <TableCell key={header} className="text-xs whitespace-nowrap">
                                {row[colIdx] !== null && row[colIdx] !== undefined ? String(row[colIdx]) : '-'}
                              </TableCell>
                            )
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between">
            <Button variant="outline" onClick={handleReset}>
              <ArrowLeft className="h-4 w-4" />
              {t('base.action.back')}
            </Button>
            <Button
              onClick={handleImport}
              disabled={loading || mappedCount === 0 || missingRequired.length > 0}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {t('base.import.import_rows', { count: String(preview.totalRows) })}
            </Button>
          </div>
        </>
      )}

      {/* Step 3: Results */}
      {step === 'result' && result && (
        <>
          {/* Summary */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-green-600">{result.imported}</div>
                  <div className="text-sm text-muted-foreground">{t('base.import.imported')}</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-yellow-600">{result.skipped}</div>
                  <div className="text-sm text-muted-foreground">{t('base.import.skipped')}</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-red-600">{result.errors.length}</div>
                  <div className="text-sm text-muted-foreground">{t('base.import.errors')}</div>
                </div>
              </div>
              <Progress
                value={(result.imported / result.total) * 100}
                className="mt-4"
              />
              <p className="text-xs text-muted-foreground text-center mt-2">
                {t('base.import.success_count', { imported: String(result.imported), total: String(result.total) })}
              </p>
            </CardContent>
          </Card>

          {/* Success message */}
          {result.imported > 0 && result.errors.length === 0 && (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle>{t('base.import.success_title')}</AlertTitle>
              <AlertDescription>
                {t('base.import.success_all', { count: String(result.imported) })}
              </AlertDescription>
            </Alert>
          )}

          {/* Errors table */}
          {result.errors.length > 0 && (
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <XCircle className="h-4 w-4 text-destructive" />
                  <p className="text-sm font-medium">{t('base.import.errors_count', { count: String(result.errors.length) })}</p>
                </div>
                <div className="overflow-auto max-h-[300px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[80px]">{t('base.import.row')}</TableHead>
                        <TableHead className="w-[150px]">{t('base.import.field')}</TableHead>
                        <TableHead>{t('base.import.message')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.errors.slice(0, 50).map((err, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs">{err.row}</TableCell>
                          <TableCell className="text-xs">{err.field}</TableCell>
                          <TableCell className="text-xs text-destructive">{err.message}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {result.errors.length > 50 && (
                    <p className="text-xs text-muted-foreground text-center py-2">
                      {t('base.import.more_errors', { count: String(result.errors.length - 50) })}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between">
            <Button variant="outline" onClick={handleReset}>
              {t('base.import.another_file')}
            </Button>
            {onClose && (
              <Button onClick={onClose}>
                {t('base.import.done')}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function StepBadge({ num, label, active, done }: { num: number; label: string; active: boolean; done: boolean }) {
  return (
    <div className={cn('flex items-center gap-1.5', active && 'text-primary')}>
      <div
        className={cn(
          'h-6 w-6 rounded-full flex items-center justify-center text-xs font-medium',
          active ? 'bg-primary text-primary-foreground' :
          done ? 'bg-primary/20 text-primary' :
          'bg-muted text-muted-foreground'
        )}
      >
        {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : num}
      </div>
      <span className="text-sm font-medium">{label}</span>
    </div>
  )
}
