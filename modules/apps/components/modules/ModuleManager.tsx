import React, { useState, useEffect } from 'react'
import { ModuleCard } from './ModuleCard'
import { ModuleDetails } from './ModuleDetails'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Search, Store, ShieldCheck, Copy, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface Module {
  id: string
  code: string
  name: string
  version: string
  description: string
  status: 'installed' | 'available' | 'upgrading' | 'installing'
  enabled: boolean
  category: string
  author: string
  dependencies: string[]
  models: string[]
  fields: Record<string, any>
  views: string[]
  icon?: string
  screenshot?: string
  size?: string
  lastUpdated?: string
}

interface ValidationIssue {
  severity: 'error' | 'warning'
  category: string
  path: string
  message: string
}

interface ValidationReport {
  module: string
  valid: boolean
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  itemsChecked: number
  durationMs: number
}

interface ModuleManagerProps {
  token: string
}

export const ModuleManager: React.FC<ModuleManagerProps> = ({ token }) => {
  const [modules, setModules] = useState<Module[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedModule, setSelectedModule] = useState<Module | null>(null)
  const [filter, setFilter] = useState<'all' | 'installed' | 'available'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [validationReport, setValidationReport] = useState<ValidationReport | null>(null)
  const [validatingModule, setValidatingModule] = useState<string | null>(null)
  const [validationDialogOpen, setValidationDialogOpen] = useState(false)
  const [allValidationReports, setAllValidationReports] = useState<ValidationReport[] | null>(null)
  const [validatingAll, setValidatingAll] = useState(false)
  const { t } = useTranslation()

  const isSystemModule = (code: string) => {
    return code === 'base' || code === 'web'
  }

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  const fetchModules = async () => {
    try {
      const response = await fetch('/api/modules', { headers, credentials: 'include' })

      if (response.ok) {
        const data = await response.json()
        const fetchedModules = data.data || data.modules || []

        setModules(fetchedModules.map((raw: any) => {
          // DB row uses `installedTables` for the model list and has no
          // `views` column — the card expects `models`/`views`/`dependencies`
          // arrays. Normalize at the boundary so the card stays simple.
          const normalized: Module = {
            ...raw,
            models: Array.isArray(raw.installedTables) ? raw.installedTables : (raw.models ?? []),
            // Views aren't stored on the modules row; the API enriches
            // with `viewCount`. The card reads `views.length`, so synth a
            // throw-away array of the right size — cheap and avoids
            // changing the card's contract.
            views: Array.isArray(raw.views)
              ? raw.views
              : (typeof raw.viewCount === 'number' ? new Array(raw.viewCount) : []),
            dependencies: Array.isArray(raw.dependencies) ? raw.dependencies : [],
            // DB column is `isactive` (returned as `isActive`); the card
            // reads `enabled`. Map at the boundary so the badge resolves
            // to Active vs Inactive instead of falsely defaulting to false.
            enabled: raw.enabled ?? raw.isActive ?? false,
          }
          if (isSystemModule(normalized.code)) {
            return { ...normalized, status: 'installed' as const, enabled: true }
          }
          return normalized
        }))
      } else {
        setModules([])
      }
    } catch {
      setModules([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchModules()
  }, [token])

  const filteredModules = modules.filter(module => {
    const matchesFilter = filter === 'all' || module.status === filter
    const matchesSearch = module.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         module.description.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = selectedCategory === 'all' || module.category === selectedCategory

    return matchesFilter && matchesSearch && matchesCategory
  })

  const categories = ['all', ...Array.from(new Set(modules.map(m => m.category)))]

  const handleModuleAction = async (moduleCode: string, action: 'install' | 'uninstall' | 'enable' | 'disable' | 'upgrade') => {
    if (isSystemModule(moduleCode) && (action === 'uninstall' || action === 'disable')) {
      toast.error(t('base.module.system_module'))
      return
    }

    // Optimistic update
    setModules(prev => prev.map(module => {
      if (module.code === moduleCode) {
        switch (action) {
          case 'install':
            return { ...module, status: 'installing' as const }
          case 'upgrade':
            return { ...module, status: 'upgrading' as const }
          default:
            return module
        }
      }
      return module
    }))

    try {
      const endpoint = action === 'enable' || action === 'disable'
        ? `/api/admin/modules/${moduleCode}/toggle`
        : `/api/admin/modules/${moduleCode}/${action}`

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        credentials: 'include',
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(data.message || `${action} completed`)
        await fetchModules()
      } else {
        const err = await response.json()
        toast.error(err.error || `${action} failed`)
        await fetchModules()
      }
    } catch (error) {
      console.error(`Error ${action}ing module:`, error)
      toast.error(`Failed to ${action} module`)
      await fetchModules()
    }
  }

  const handleValidateModule = async (moduleCode: string) => {
    setValidatingModule(moduleCode)
    try {
      const response = await fetch(`/api/admin/modules/${moduleCode}/validate`, { headers })
      if (response.ok) {
        const result = await response.json()
        setValidationReport(result.data)
        setAllValidationReports(null)
        setValidationDialogOpen(true)
      } else {
        const err = await response.json()
        toast.error(err.error || 'Validation failed')
      }
    } catch {
      toast.error('Failed to validate module')
    } finally {
      setValidatingModule(null)
    }
  }

  const handleValidateAll = async () => {
    setValidatingAll(true)
    try {
      const response = await fetch('/api/admin/modules/validate', { headers })
      if (response.ok) {
        const result = await response.json()
        setAllValidationReports(result.data.reports)
        setValidationReport(null)
        setValidationDialogOpen(true)
      } else {
        const err = await response.json()
        toast.error(err.error || 'Validation failed')
      }
    } catch {
      toast.error('Failed to validate modules')
    } finally {
      setValidatingAll(false)
    }
  }

  const copyValidationReport = (reports: ValidationReport[]) => {
    const lines: string[] = []
    for (const report of reports) {
      if (report.errors.length === 0 && report.warnings.length === 0) continue
      lines.push(`=== ${report.module} ===`)
      for (const e of report.errors) {
        lines.push(`  ERROR [${e.category}] ${e.path}: ${e.message}`)
      }
      for (const w of report.warnings) {
        lines.push(`  WARN  [${w.category}] ${w.path}: ${w.message}`)
      }
      lines.push('')
    }
    navigator.clipboard.writeText(lines.join('\n'))
    toast.success('Copied to clipboard')
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">{t('base.module.manager_title')}</h2>
          <p className="text-muted-foreground">{t('base.module.manager_desc')}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleValidateAll}
            disabled={validatingAll}
          >
            <ShieldCheck className="h-4 w-4" />
            {validatingAll ? 'Validating...' : 'Validate All'}
          </Button>
          <Button>
            <Store className="h-4 w-4" />
            {t('base.action.browse_store')}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('base.module.search')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ps-9"
              />
            </div>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map(category => (
                  <SelectItem key={category} value={category}>
                    {category === 'all' ? t('base.module.all_categories') : category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex rounded-lg border">
              {(['all', 'installed', 'available'] as const).map((filterOption) => (
                <Button
                  key={filterOption}
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'rounded-none first:rounded-s-lg last:rounded-e-lg',
                    filter === filterOption && 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
                  )}
                  onClick={() => setFilter(filterOption)}
                >
                  {filterOption === 'all' ? t('base.action.all') : filterOption === 'installed' ? t('base.module.filter_installed') : t('base.module.filter_available')}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Module Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredModules.map((module) => (
          <ModuleCard
            key={module.id}
            module={module}
            onAction={handleModuleAction}
            onViewDetails={setSelectedModule}
            onValidate={handleValidateModule}
            validating={validatingModule === module.code}
          />
        ))}
      </div>

      {filteredModules.length === 0 && (
        <div className="text-center py-12">
          <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">{t('base.module.no_modules')}</h3>
          <p className="text-muted-foreground">{t('base.module.no_modules_desc')}</p>
        </div>
      )}

      {/* Module Details Dialog */}
      {selectedModule && (
        <ModuleDetails
          module={selectedModule}
          onClose={() => setSelectedModule(null)}
          onAction={handleModuleAction}
        />
      )}

      {/* Validation Report Dialog */}
      <Dialog open={validationDialogOpen} onOpenChange={setValidationDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" />
              {validationReport ? `Validation: ${validationReport.module}` : 'Validation Report'}
            </DialogTitle>
          </DialogHeader>

          {/* Single module report */}
          {validationReport && (
            <ValidationReportView
              reports={[validationReport]}
              onCopy={() => copyValidationReport([validationReport])}
            />
          )}

          {/* All modules report */}
          {allValidationReports && (
            <ValidationReportView
              reports={allValidationReports}
              onCopy={() => copyValidationReport(allValidationReports)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ValidationReportView({ reports, onCopy }: { reports: ValidationReport[]; onCopy: () => void }) {
  const totalErrors = reports.reduce((s, r) => s + r.errors.length, 0)
  const totalWarnings = reports.reduce((s, r) => s + r.warnings.length, 0)
  const validCount = reports.filter(r => r.valid).length

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex items-center justify-between">
        <div className="flex gap-3">
          <Badge variant={totalErrors === 0 ? 'default' : 'destructive'} className="gap-1">
            {totalErrors === 0 ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
            {totalErrors} errors
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <AlertTriangle className="h-3 w-3" />
            {totalWarnings} warnings
          </Badge>
          {reports.length > 1 && (
            <Badge variant="outline">
              {validCount}/{reports.length} valid
            </Badge>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={onCopy} className="gap-1">
          <Copy className="h-3 w-3" />
          Copy
        </Button>
      </div>

      {/* Per-module issues */}
      {reports.map((report) => {
        const hasIssues = report.errors.length > 0 || report.warnings.length > 0
        if (!hasIssues && reports.length > 1) {
          return (
            <div key={report.module} className="flex items-center gap-2 text-sm text-muted-foreground px-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <span className="font-medium">{report.module}</span>
              <span>— {report.itemsChecked} items, {report.durationMs}ms</span>
            </div>
          )
        }

        return (
          <Card key={report.module} className={cn(!report.valid && 'border-destructive/50')}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {report.valid
                    ? <CheckCircle2 className="h-4 w-4 text-green-500" />
                    : <XCircle className="h-4 w-4 text-destructive" />}
                  <span className="font-semibold">{report.module}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {report.itemsChecked} items, {report.durationMs}ms
                </span>
              </div>

              {report.errors.length > 0 && (
                <div className="space-y-1">
                  {report.errors.map((issue, i) => (
                    <div key={i} className="flex gap-2 text-sm bg-destructive/10 rounded px-2 py-1">
                      <XCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-mono text-xs text-muted-foreground">[{issue.category}] {issue.path}</span>
                        <p className="text-destructive">{issue.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {report.warnings.length > 0 && (
                <div className="space-y-1">
                  {report.warnings.map((issue, i) => (
                    <div key={i} className="flex gap-2 text-sm bg-yellow-500/10 rounded px-2 py-1">
                      <AlertTriangle className="h-4 w-4 text-yellow-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-mono text-xs text-muted-foreground">[{issue.category}] {issue.path}</span>
                        <p className="text-yellow-700 dark:text-yellow-400">{issue.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
