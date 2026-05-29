import React, { useState, useEffect, useCallback } from 'react'
import {
  Zap, Search, Plus, ChevronRight, ChevronLeft, Check, X, AlertCircle,
  RefreshCw, Loader2, Trash2, Play, Pause, Settings, ExternalLink,
  CreditCard, Brain, MessageSquare, Cloud, Database, Mail, Phone,
  FileSpreadsheet, Hash, Globe, GitBranch, Plug, ArrowRightLeft,
  Clock, Shield, MoreVertical, Copy, CheckCircle2, XCircle, Info,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/lib/pageRegistry'

// ── Types ──

interface IntegrationTemplate {
  code: string
  name: string
  description: string
  category: TemplateCategory
  icon: React.ElementType
  color: string
  authType: AuthType
  defaultBaseUrl: string
  defaultHeaders?: Record<string, string>
}

type TemplateCategory = 'payment' | 'ai' | 'communication' | 'storage' | 'data' | 'other'
type AuthType = 'bearer_token' | 'basic' | 'api_key' | 'oauth2' | 'custom_header'
type IntegrationStatus = 'draft' | 'testing' | 'active' | 'error' | 'disabled'

interface Integration {
  id: string
  name: string
  code: string
  description: string
  templateCode: string
  status: IntegrationStatus
  baseUrl: string
  authType: AuthType
  authConfig: Record<string, string>
  headers: { key: string; value: string }[]
  fieldMappings: FieldMapping[]
  syncEnabled: boolean
  syncDirection: 'inbound' | 'outbound' | 'bidirectional'
  syncSchedule: string
  lastSyncAt: string | null
  createdAt: string
  updatedAt: string
}

interface FieldMapping {
  id: string
  externalField: string
  model: string
  field: string
}

// ── Template registry ──
//
// Branded provider templates (Stripe, OpenAI, SendGrid, Slack, …) are
// NO LONGER hardcoded here. They load at runtime from
// `GET /api/v1/integration_templates` so admins/operators control what's
// available without editing source.
//
// The two entries below — `custom_rest` and `custom_graphql` — are NOT
// branded integrations. They're generic "build any integration"
// adapters: the user supplies the URL, auth, and headers themselves.
// Keeping them inline guarantees the New-Integration flow is never
// dead in the water even if no templates have been registered.
const GENERIC_TEMPLATES: IntegrationTemplate[] = [
  {
    code: 'custom_rest',
    name: 'Custom REST API',
    description: 'Connect to any REST API with flexible authentication and custom configuration.',
    category: 'other',
    icon: Globe,
    color: '#6366F1',
    authType: 'bearer_token',
    defaultBaseUrl: '',
  },
  {
    code: 'custom_graphql',
    name: 'Custom GraphQL',
    description: 'Connect to any GraphQL endpoint with flexible queries and mutations.',
    category: 'other',
    icon: Hash,
    color: '#E535AB',
    authType: 'bearer_token',
    defaultBaseUrl: '',
  },
]

// ── Icon resolution for runtime-loaded templates ──
//
// The API returns icon as a string ("credit-card" / "brain" / …). We
// map known names to the same lucide components used by inline
// generics so the visual treatment stays consistent. Unknown icons
// fall back to the generic Plug icon.
const ICON_MAP: Record<string, React.ElementType> = {
  'credit-card': CreditCard,
  brain: Brain,
  sparkles: Brain,
  mail: Mail,
  phone: Phone,
  cloud: Cloud,
  database: Database,
  'file-spreadsheet': FileSpreadsheet,
  'message-square': MessageSquare,
  'git-branch': GitBranch,
  globe: Globe,
  hash: Hash,
  plug: Plug,
}
function resolveIcon(name: string | undefined | null): React.ElementType {
  if (!name) return Plug
  return ICON_MAP[name] || Plug
}

const CATEGORY_LABELS: Record<TemplateCategory | 'all', string> = {
  all: 'All',
  data: 'Data',
  communication: 'Communication',
  storage: 'Storage',
  payment: 'Payment',
  ai: 'AI',
  other: 'Other',
}

const STATUS_CONFIG: Record<IntegrationStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  testing: { label: 'Testing', className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300' },
  active: { label: 'Active', className: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' },
  error: { label: 'Error', className: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' },
  disabled: { label: 'Disabled', className: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-500' },
}

const AUTH_LABELS: Record<AuthType, string> = {
  bearer_token: 'Bearer Token / API Key',
  basic: 'Basic Auth',
  api_key: 'API Key Header',
  oauth2: 'OAuth 2.0',
  custom_header: 'Custom Header',
}

const SYNC_DIRECTIONS = [
  { value: 'inbound', label: 'Inbound (External to Buildlish)' },
  { value: 'outbound', label: 'Outbound (Buildlish to External)' },
  { value: 'bidirectional', label: 'Bidirectional' },
]

// ── Helpers ──

function generateCode(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15)
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return 'Never'
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

// ── Main Component ──

export const fullPage = true

export default function IntegrationHub({ token, user }: PageProps) {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<TemplateCategory | 'all'>('all')
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Templates list — branded provider templates (Stripe, OpenAI, etc.)
  // load from /api/v1/integration_templates at runtime; if the endpoint
  // is unavailable or empty the user still gets the generic Custom REST
  // / Custom GraphQL fallbacks. Nothing in this component falls back to
  // a hardcoded provider list.
  const [templates, setTemplates] = useState<IntegrationTemplate[]>(GENERIC_TEMPLATES)

  // Configuration panel state
  const [configOpen, setConfigOpen] = useState(false)
  const [configStep, setConfigStep] = useState(0)
  const [editingIntegration, setEditingIntegration] = useState<Partial<Integration> | null>(null)
  const [selectedTemplate, setSelectedTemplate] = useState<IntegrationTemplate | null>(null)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [testLoading, setTestLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const headers = useCallback((): Record<string, string> => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }), [token])

  // ── Data Loading ──

  const loadIntegrations = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/data/integrations?limit=200', { headers: headers() })
      if (!res.ok) throw new Error(`Failed to load integrations (${res.status})`)
      const data = await res.json()
      const records = data.data?.records || data.data || []
      setIntegrations(records)
    } catch (err: any) {
      console.error('Failed to load integrations:', err)
      setError(err.message || 'Failed to load integrations')
      setIntegrations([])
    } finally {
      setLoading(false)
    }
  }, [headers])

  useEffect(() => {
    loadIntegrations()
  }, [loadIntegrations])

  // Templates feed — pulls branded provider templates from the API and
  // merges them with the inline generics. The generics always show even
  // when the API errors / 404s (endpoint hasn't been wired yet) so the
  // user can still build a "Custom REST" or "Custom GraphQL" integration
  // from scratch. No hardcoded branded providers anywhere in this file.
  useEffect(() => {
    let cancelled = false
    fetch('/api/v1/integration_templates?limit=200', { headers: headers() })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (cancelled || !res?.data) return
        const remote: IntegrationTemplate[] = (res.data || []).map((t: any) => ({
          code: t.code,
          name: t.name,
          description: t.description || '',
          category: (t.category || 'other') as TemplateCategory,
          icon: resolveIcon(t.icon),
          color: t.color || '#6366F1',
          authType: (t.authType || 'bearer_token') as AuthType,
          defaultBaseUrl: t.defaultBaseUrl || '',
          defaultHeaders: t.defaultHeaders || undefined,
        }))
        // De-dupe — remote rows win over generics with the same code
        // (admin can re-skin even the custom_rest entry if they want).
        const byCode = new Map<string, IntegrationTemplate>()
        for (const g of GENERIC_TEMPLATES) byCode.set(g.code, g)
        for (const r of remote) byCode.set(r.code, r)
        setTemplates([...byCode.values()])
      })
      .catch(() => {
        // API not available → keep generics only. No-op.
      })
    return () => { cancelled = true }
  }, [headers])

  // ── Template Filtering ──

  const filteredTemplates = templates.filter((t) => {
    const matchesSearch = !search ||
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase())
    const matchesCategory = categoryFilter === 'all' || t.category === categoryFilter
    return matchesSearch && matchesCategory
  })

  // ── Configuration Handlers ──

  const openConfigForTemplate = (template: IntegrationTemplate) => {
    setSelectedTemplate(template)
    setEditingIntegration({
      name: template.name,
      code: template.code,
      description: template.description,
      templateCode: template.code,
      status: 'draft',
      baseUrl: template.defaultBaseUrl,
      authType: template.authType,
      authConfig: {},
      headers: template.defaultHeaders
        ? Object.entries(template.defaultHeaders).map(([key, value]) => ({ key, value }))
        : [],
      fieldMappings: [],
      syncEnabled: false,
      syncDirection: 'inbound',
      syncSchedule: '0 */6 * * *',
    })
    setConfigStep(0)
    setTestResult(null)
    setConfigOpen(true)
  }

  const openConfigForExisting = (integration: Integration) => {
    const template = templates.find((t) => t.code === integration.templateCode) || null
    setSelectedTemplate(template)
    setEditingIntegration({ ...integration })
    setConfigStep(0)
    setTestResult(null)
    setConfigOpen(true)
  }

  const closeConfig = () => {
    setConfigOpen(false)
    setEditingIntegration(null)
    setSelectedTemplate(null)
    setTestResult(null)
    setConfigStep(0)
  }

  const updateField = (field: string, value: any) => {
    setEditingIntegration((prev) => prev ? { ...prev, [field]: value } : prev)
  }

  const updateAuthConfig = (key: string, value: string) => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      return { ...prev, authConfig: { ...prev.authConfig, [key]: value } }
    })
  }

  const addHeader = () => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      return { ...prev, headers: [...(prev.headers || []), { key: '', value: '' }] }
    })
  }

  const updateHeader = (index: number, field: 'key' | 'value', value: string) => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      const updated = [...(prev.headers || [])]
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, headers: updated }
    })
  }

  const removeHeader = (index: number) => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      const updated = [...(prev.headers || [])]
      updated.splice(index, 1)
      return { ...prev, headers: updated }
    })
  }

  const addFieldMapping = () => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        fieldMappings: [...(prev.fieldMappings || []), { id: generateId(), externalField: '', model: '', field: '' }],
      }
    })
  }

  const updateFieldMapping = (index: number, key: keyof FieldMapping, value: string) => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      const updated = [...(prev.fieldMappings || [])]
      updated[index] = { ...updated[index], [key]: value }
      return { ...prev, fieldMappings: updated }
    })
  }

  const removeFieldMapping = (index: number) => {
    setEditingIntegration((prev) => {
      if (!prev) return prev
      const updated = [...(prev.fieldMappings || [])]
      updated.splice(index, 1)
      return { ...prev, fieldMappings: updated }
    })
  }

  // ── API Actions ──

  const testConnection = async () => {
    if (!editingIntegration) return
    setTestLoading(true)
    setTestResult(null)
    try {
      const res = await fetch('/api/data/integrations/action/actionTestConnection', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          baseUrl: editingIntegration.baseUrl,
          authType: editingIntegration.authType,
          authConfig: editingIntegration.authConfig,
          headers: editingIntegration.headers,
        }),
      })
      const data = await res.json()
      if (res.ok && data.success !== false) {
        setTestResult({ success: true, message: data.message || 'Connection successful' })
      } else {
        setTestResult({ success: false, message: data.error || data.message || 'Connection failed' })
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || 'Network error during test' })
    } finally {
      setTestLoading(false)
    }
  }

  const saveIntegration = async () => {
    if (!editingIntegration) return
    setSaving(true)
    try {
      const payload = { ...editingIntegration }
      const isUpdate = !!editingIntegration.id
      const url = isUpdate
        ? `/api/data/integrations/${editingIntegration.id}`
        : '/api/data/integrations'
      const method = isUpdate ? 'PUT' : 'POST'

      const res = await fetch(url, { method, headers: headers(), body: JSON.stringify(payload) })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Save failed (${res.status})`)
      }
      await loadIntegrations()
      closeConfig()
    } catch (err: any) {
      setError(err.message || 'Failed to save integration')
    } finally {
      setSaving(false)
    }
  }

  const toggleIntegrationStatus = async (integration: Integration) => {
    const newStatus = integration.status === 'active' ? 'disabled' : 'active'
    try {
      await fetch(`/api/data/integrations/${integration.id}`, {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify({ status: newStatus }),
      })
      await loadIntegrations()
    } catch (err: any) {
      setError(err.message || 'Failed to update status')
    }
  }

  // ── Stats ──

  const totalTemplates = templates.length
  const activeCount = integrations.filter((i) => i.status === 'active').length
  const totalConfigured = integrations.length

  // ── Configuration Step Labels ──

  const CONFIG_STEPS = ['Basic Info', 'Connection', 'Test', 'Field Mapping', 'Sync']

  // ── Render ──

  return (
    <div className="h-full flex flex-col bg-background text-foreground overflow-hidden">
      {/* ── Header ── */}
      <div className="shrink-0 border-b border-border bg-card px-6 py-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
              <Zap className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Integration Hub</h1>
              <p className="text-sm text-muted-foreground">Connect your favorite tools and services</p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Stats pills */}
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-medium">
                {totalTemplates} templates
              </span>
              <span className="px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-medium">
                {totalConfigured} configured
              </span>
              <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 font-medium">
                {activeCount} active
              </span>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search integrations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={cn(
                  'h-9 w-64 rounded-md border border-border bg-background pl-9 pr-3 text-sm',
                  'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring',
                )}
              />
            </div>

            <button
              onClick={loadIntegrations}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 h-9 rounded-md text-sm font-medium',
                'border border-border bg-background hover:bg-accent transition-colors',
              )}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              Refresh
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1 mt-4 overflow-x-auto pb-1">
          {(Object.keys(CATEGORY_LABELS) as (TemplateCategory | 'all')[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                'px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors',
                categoryFilter === cat
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* ── Error Banner ── */}
      {error && (
        <div className="mx-6 mt-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="shrink-0 hover:opacity-70">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Body ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 space-y-8">
          {/* ── Active Integrations ── */}
          {integrations.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Active Integrations ({integrations.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {integrations.map((integration) => {
                  const template = templates.find((t) => t.code === integration.templateCode)
                  const IconComp = template?.icon || Plug
                  const color = template?.color || '#6366F1'
                  const statusCfg = STATUS_CONFIG[integration.status] || STATUS_CONFIG.draft

                  return (
                    <div
                      key={integration.id}
                      className="group relative bg-card border border-border rounded-lg overflow-hidden hover:shadow-md transition-shadow"
                    >
                      <div className="h-1" style={{ backgroundColor: color }} />
                      <div className="p-4">
                        <div className="flex items-start gap-3">
                          <div
                            className="flex items-center justify-center w-9 h-9 rounded-lg shrink-0"
                            style={{ backgroundColor: `${color}15` }}
                          >
                            <IconComp className="w-4.5 h-4.5" style={{ color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium text-sm truncate">{integration.name}</h3>
                              <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-medium', statusCfg.className)}>
                                {statusCfg.label}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {integration.code} &middot; {AUTH_LABELS[integration.authType] || integration.authType}
                            </p>
                            {integration.lastSyncAt && (
                              <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Last sync: {timeAgo(integration.lastSyncAt)}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Quick Actions */}
                        <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-border">
                          <button
                            onClick={() => openConfigForExisting(integration)}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium',
                              'text-muted-foreground hover:text-foreground hover:bg-accent transition-colors',
                            )}
                          >
                            <Settings className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            onClick={() => toggleIntegrationStatus(integration)}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium',
                              'text-muted-foreground hover:text-foreground hover:bg-accent transition-colors',
                            )}
                          >
                            {integration.status === 'active' ? (
                              <>
                                <Pause className="w-3 h-3" />
                                Disable
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" />
                                Enable
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => {
                              setSelectedTemplate(templates.find((t) => t.code === integration.templateCode) || null)
                              setEditingIntegration({ ...integration })
                              setConfigStep(2)
                              setTestResult(null)
                              setConfigOpen(true)
                            }}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium',
                              'text-muted-foreground hover:text-foreground hover:bg-accent transition-colors',
                            )}
                          >
                            <Zap className="w-3 h-3" />
                            Test
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* ── Template Gallery ── */}
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Available Templates ({filteredTemplates.length})
            </h2>

            {loading && integrations.length === 0 ? (
              <div className="flex items-center justify-center h-48">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <Search className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-sm">No templates match your search</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredTemplates.map((template) => {
                  const existingCount = integrations.filter((i) => i.templateCode === template.code).length
                  return (
                    <div
                      key={template.code}
                      className="group relative bg-card border border-border rounded-lg overflow-hidden hover:shadow-lg transition-all hover:border-primary/30"
                    >
                      <div className="h-1.5" style={{ backgroundColor: template.color }} />
                      <div className="p-4">
                        <div className="flex items-start gap-3">
                          <div
                            className="flex items-center justify-center w-10 h-10 rounded-lg shrink-0"
                            style={{ backgroundColor: `${template.color}15` }}
                          >
                            <template.icon className="w-5 h-5" style={{ color: template.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-sm">{template.name}</h3>
                            <span className={cn(
                              'inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded-full font-medium',
                              'bg-muted text-muted-foreground capitalize',
                            )}>
                              {template.category}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-3 line-clamp-2 leading-relaxed">
                          {template.description}
                        </p>
                        <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
                          {existingCount > 0 ? (
                            <span className="text-[10px] text-muted-foreground">
                              {existingCount} configured
                            </span>
                          ) : (
                            <span />
                          )}
                          <button
                            onClick={() => openConfigForTemplate(template)}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                              'bg-primary text-primary-foreground hover:bg-primary/90',
                            )}
                          >
                            <Plus className="w-3 h-3" />
                            Configure
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ── Configuration Slide-over Panel ── */}
      {configOpen && editingIntegration && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40" onClick={closeConfig} />

          {/* Panel */}
          <div className="relative w-full max-w-2xl bg-background border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            {/* Panel Header */}
            <div className="shrink-0 border-b border-border px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {selectedTemplate && (
                    <div
                      className="flex items-center justify-center w-8 h-8 rounded-lg"
                      style={{ backgroundColor: `${selectedTemplate.color}15` }}
                    >
                      <selectedTemplate.icon className="w-4 h-4" style={{ color: selectedTemplate.color }} />
                    </div>
                  )}
                  <div>
                    <h2 className="font-semibold text-sm">
                      {editingIntegration.id ? 'Edit' : 'Configure'} Integration
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {selectedTemplate?.name || editingIntegration.name || 'Custom'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeConfig}
                  className="p-1.5 rounded-md hover:bg-accent transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Step Indicator */}
              <div className="flex items-center gap-1 mt-4">
                {CONFIG_STEPS.map((label, idx) => (
                  <button
                    key={label}
                    onClick={() => setConfigStep(idx)}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                      configStep === idx
                        ? 'bg-primary text-primary-foreground'
                        : idx < configStep
                          ? 'bg-primary/10 text-primary'
                          : 'text-muted-foreground hover:bg-accent',
                    )}
                  >
                    <span className={cn(
                      'w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold',
                      configStep === idx
                        ? 'bg-primary-foreground text-primary'
                        : idx < configStep
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground',
                    )}>
                      {idx < configStep ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                    </span>
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Panel Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Step 0: Basic Info */}
              {configStep === 0 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1.5">Name</label>
                    <input
                      type="text"
                      value={editingIntegration.name || ''}
                      onChange={(e) => {
                        updateField('name', e.target.value)
                        if (!editingIntegration.id) {
                          updateField('code', generateCode(e.target.value))
                        }
                      }}
                      className={cn(
                        'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                        'focus:outline-none focus:ring-2 focus:ring-ring',
                      )}
                      placeholder="My Stripe Integration"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1.5">Code</label>
                    <input
                      type="text"
                      value={editingIntegration.code || ''}
                      onChange={(e) => updateField('code', e.target.value)}
                      className={cn(
                        'w-full h-9 rounded-md border border-border bg-muted px-3 text-sm font-mono',
                        'focus:outline-none focus:ring-2 focus:ring-ring',
                      )}
                      placeholder="my_stripe_integration"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Unique identifier. Auto-generated from name.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1.5">Description</label>
                    <textarea
                      value={editingIntegration.description || ''}
                      onChange={(e) => updateField('description', e.target.value)}
                      rows={3}
                      className={cn(
                        'w-full rounded-md border border-border bg-background px-3 py-2 text-sm',
                        'focus:outline-none focus:ring-2 focus:ring-ring resize-none',
                      )}
                      placeholder="Describe what this integration does..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1.5">Authentication Type</label>
                    <select
                      value={editingIntegration.authType || 'bearer_token'}
                      onChange={(e) => updateField('authType', e.target.value)}
                      className={cn(
                        'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                        'focus:outline-none focus:ring-2 focus:ring-ring',
                      )}
                    >
                      {Object.entries(AUTH_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Step 1: Connection */}
              {configStep === 1 && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium mb-1.5">Base URL</label>
                    <input
                      type="url"
                      value={editingIntegration.baseUrl || ''}
                      onChange={(e) => updateField('baseUrl', e.target.value)}
                      className={cn(
                        'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                        'focus:outline-none focus:ring-2 focus:ring-ring',
                      )}
                      placeholder="https://api.example.com/v1"
                    />
                  </div>

                  {/* Auth-specific fields */}
                  <div className="rounded-lg border border-border p-4 space-y-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="w-4 h-4 text-muted-foreground" />
                      <h3 className="text-sm font-medium">
                        {AUTH_LABELS[editingIntegration.authType as AuthType] || 'Authentication'}
                      </h3>
                    </div>

                    {editingIntegration.authType === 'bearer_token' && (
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          Token / API Key
                        </label>
                        <input
                          type="password"
                          value={editingIntegration.authConfig?.token || ''}
                          onChange={(e) => updateAuthConfig('token', e.target.value)}
                          className={cn(
                            'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                            'focus:outline-none focus:ring-2 focus:ring-ring',
                          )}
                          placeholder="sk-..."
                        />
                      </div>
                    )}

                    {editingIntegration.authType === 'basic' && (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Username</label>
                          <input
                            type="text"
                            value={editingIntegration.authConfig?.username || ''}
                            onChange={(e) => updateAuthConfig('username', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="Account SID or username"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Password</label>
                          <input
                            type="password"
                            value={editingIntegration.authConfig?.password || ''}
                            onChange={(e) => updateAuthConfig('password', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="Auth token or password"
                          />
                        </div>
                      </>
                    )}

                    {editingIntegration.authType === 'api_key' && (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">API Key</label>
                          <input
                            type="password"
                            value={editingIntegration.authConfig?.apiKey || ''}
                            onChange={(e) => updateAuthConfig('apiKey', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="Your API key"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Header Name</label>
                          <input
                            type="text"
                            value={editingIntegration.authConfig?.headerName || ''}
                            onChange={(e) => updateAuthConfig('headerName', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="x-api-key"
                          />
                        </div>
                      </>
                    )}

                    {editingIntegration.authType === 'oauth2' && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-muted-foreground mb-1">Client ID</label>
                            <input
                              type="text"
                              value={editingIntegration.authConfig?.clientId || ''}
                              onChange={(e) => updateAuthConfig('clientId', e.target.value)}
                              className={cn(
                                'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                                'focus:outline-none focus:ring-2 focus:ring-ring',
                              )}
                              placeholder="Client ID"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-muted-foreground mb-1">Client Secret</label>
                            <input
                              type="password"
                              value={editingIntegration.authConfig?.clientSecret || ''}
                              onChange={(e) => updateAuthConfig('clientSecret', e.target.value)}
                              className={cn(
                                'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                                'focus:outline-none focus:ring-2 focus:ring-ring',
                              )}
                              placeholder="Client Secret"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Authorization URL</label>
                          <input
                            type="url"
                            value={editingIntegration.authConfig?.authUrl || ''}
                            onChange={(e) => updateAuthConfig('authUrl', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="https://accounts.google.com/o/oauth2/v2/auth"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Token URL</label>
                          <input
                            type="url"
                            value={editingIntegration.authConfig?.tokenUrl || ''}
                            onChange={(e) => updateAuthConfig('tokenUrl', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="https://oauth2.googleapis.com/token"
                          />
                        </div>
                      </>
                    )}

                    {editingIntegration.authType === 'custom_header' && (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Header Name</label>
                          <input
                            type="text"
                            value={editingIntegration.authConfig?.headerName || ''}
                            onChange={(e) => updateAuthConfig('headerName', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="Authorization"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Header Value</label>
                          <input
                            type="password"
                            value={editingIntegration.authConfig?.headerValue || ''}
                            onChange={(e) => updateAuthConfig('headerValue', e.target.value)}
                            className={cn(
                              'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="AWS4-HMAC-SHA256 ..."
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Custom Headers */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-medium">Custom Headers</label>
                      <button
                        onClick={addHeader}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium',
                          'text-primary hover:bg-primary/10 transition-colors',
                        )}
                      >
                        <Plus className="w-3 h-3" />
                        Add Header
                      </button>
                    </div>
                    {(editingIntegration.headers || []).length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2">No custom headers configured</p>
                    ) : (
                      <div className="space-y-2">
                        {(editingIntegration.headers || []).map((header, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={header.key}
                              onChange={(e) => updateHeader(idx, 'key', e.target.value)}
                              className={cn(
                                'flex-1 h-8 rounded-md border border-border bg-background px-2 text-xs font-mono',
                                'focus:outline-none focus:ring-2 focus:ring-ring',
                              )}
                              placeholder="Header name"
                            />
                            <input
                              type="text"
                              value={header.value}
                              onChange={(e) => updateHeader(idx, 'value', e.target.value)}
                              className={cn(
                                'flex-1 h-8 rounded-md border border-border bg-background px-2 text-xs font-mono',
                                'focus:outline-none focus:ring-2 focus:ring-ring',
                              )}
                              placeholder="Header value"
                            />
                            <button
                              onClick={() => removeHeader(idx)}
                              className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2: Test Connection */}
              {configStep === 2 && (
                <div className="space-y-5">
                  <div className="text-center py-8">
                    <div className="flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mx-auto mb-4">
                      <Zap className="w-7 h-7 text-primary" />
                    </div>
                    <h3 className="font-semibold text-lg mb-1">Test Your Connection</h3>
                    <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                      Verify that Buildlish can reach the external service with the credentials you provided.
                    </p>
                  </div>

                  {/* Connection Summary */}
                  <div className="rounded-lg border border-border p-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Endpoint</span>
                      <span className="font-mono text-xs truncate ml-4 max-w-[300px]">
                        {editingIntegration.baseUrl || '(not set)'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Auth Type</span>
                      <span>{AUTH_LABELS[editingIntegration.authType as AuthType] || 'None'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Headers</span>
                      <span>{(editingIntegration.headers || []).length} custom</span>
                    </div>
                  </div>

                  <button
                    onClick={testConnection}
                    disabled={testLoading}
                    className={cn(
                      'w-full inline-flex items-center justify-center gap-2 h-10 rounded-md text-sm font-medium transition-colors',
                      'bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50',
                    )}
                  >
                    {testLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Testing...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        Test Connection
                      </>
                    )}
                  </button>

                  {/* Test Result */}
                  {testResult && (
                    <div className={cn(
                      'rounded-lg border p-4 flex items-start gap-3',
                      testResult.success
                        ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950'
                        : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950',
                    )}>
                      {testResult.success ? (
                        <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className={cn(
                          'font-medium text-sm',
                          testResult.success
                            ? 'text-green-700 dark:text-green-300'
                            : 'text-red-700 dark:text-red-300',
                        )}>
                          {testResult.success ? 'Connection Successful' : 'Connection Failed'}
                        </p>
                        <p className={cn(
                          'text-xs mt-1',
                          testResult.success
                            ? 'text-green-600 dark:text-green-400'
                            : 'text-red-600 dark:text-red-400',
                        )}>
                          {testResult.message}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Field Mapping */}
              {configStep === 3 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2">
                    <ArrowRightLeft className="w-4 h-4 text-muted-foreground" />
                    <h3 className="font-semibold text-sm">Field Mapping</h3>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                      Optional
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Map fields from the external service to Buildlish model fields. This enables automatic data synchronization.
                  </p>

                  {(editingIntegration.fieldMappings || []).length === 0 ? (
                    <div className="border border-dashed border-border rounded-lg p-6 text-center">
                      <ArrowRightLeft className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground mb-3">No field mappings configured</p>
                      <button
                        onClick={addFieldMapping}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium',
                          'bg-primary text-primary-foreground hover:bg-primary/90 transition-colors',
                        )}
                      >
                        <Plus className="w-3 h-3" />
                        Add Mapping
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Column Headers */}
                      <div className="grid grid-cols-[1fr_auto_1fr_1fr_auto] gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground px-1">
                        <span>External Field</span>
                        <span />
                        <span>Model</span>
                        <span>Field</span>
                        <span />
                      </div>

                      {(editingIntegration.fieldMappings || []).map((mapping, idx) => (
                        <div key={mapping.id} className="grid grid-cols-[1fr_auto_1fr_1fr_auto] gap-2 items-center">
                          <input
                            type="text"
                            value={mapping.externalField}
                            onChange={(e) => updateFieldMapping(idx, 'externalField', e.target.value)}
                            className={cn(
                              'h-8 rounded-md border border-border bg-background px-2 text-xs font-mono',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="e.g. customer.email"
                          />
                          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                          <input
                            type="text"
                            value={mapping.model}
                            onChange={(e) => updateFieldMapping(idx, 'model', e.target.value)}
                            className={cn(
                              'h-8 rounded-md border border-border bg-background px-2 text-xs',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="e.g. Company"
                          />
                          <input
                            type="text"
                            value={mapping.field}
                            onChange={(e) => updateFieldMapping(idx, 'field', e.target.value)}
                            className={cn(
                              'h-8 rounded-md border border-border bg-background px-2 text-xs',
                              'focus:outline-none focus:ring-2 focus:ring-ring',
                            )}
                            placeholder="e.g. email"
                          />
                          <button
                            onClick={() => removeFieldMapping(idx)}
                            className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      <button
                        onClick={addFieldMapping}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium',
                          'text-primary hover:bg-primary/10 transition-colors',
                        )}
                      >
                        <Plus className="w-3 h-3" />
                        Add Another Mapping
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Step 4: Sync Settings */}
              {configStep === 4 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-muted-foreground" />
                    <h3 className="font-semibold text-sm">Sync Settings</h3>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                      Optional
                    </span>
                  </div>

                  {/* Enable Sync Toggle */}
                  <div className="flex items-center justify-between rounded-lg border border-border p-4">
                    <div>
                      <p className="text-sm font-medium">Enable Automatic Sync</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Periodically synchronize data between Buildlish and the external service
                      </p>
                    </div>
                    <button
                      onClick={() => updateField('syncEnabled', !editingIntegration.syncEnabled)}
                      className={cn(
                        'relative w-10 h-5 rounded-full transition-colors',
                        editingIntegration.syncEnabled ? 'bg-primary' : 'bg-muted',
                      )}
                    >
                      <div className={cn(
                        'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
                        editingIntegration.syncEnabled ? 'translate-x-5' : 'translate-x-0.5',
                      )} />
                    </button>
                  </div>

                  {editingIntegration.syncEnabled && (
                    <>
                      <div>
                        <label className="block text-sm font-medium mb-1.5">Sync Direction</label>
                        <select
                          value={editingIntegration.syncDirection || 'inbound'}
                          onChange={(e) => updateField('syncDirection', e.target.value)}
                          className={cn(
                            'w-full h-9 rounded-md border border-border bg-background px-3 text-sm',
                            'focus:outline-none focus:ring-2 focus:ring-ring',
                          )}
                        >
                          {SYNC_DIRECTIONS.map((dir) => (
                            <option key={dir.value} value={dir.value}>{dir.label}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium mb-1.5">Cron Schedule</label>
                        <input
                          type="text"
                          value={editingIntegration.syncSchedule || ''}
                          onChange={(e) => updateField('syncSchedule', e.target.value)}
                          className={cn(
                            'w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono',
                            'focus:outline-none focus:ring-2 focus:ring-ring',
                          )}
                          placeholder="0 */6 * * *"
                        />
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Standard cron expression. Default: every 6 hours.
                        </p>
                      </div>

                      {/* Preset Schedules */}
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-2">Quick Presets</label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: 'Every 15 min', cron: '*/15 * * * *' },
                            { label: 'Every hour', cron: '0 * * * *' },
                            { label: 'Every 6 hours', cron: '0 */6 * * *' },
                            { label: 'Daily at midnight', cron: '0 0 * * *' },
                            { label: 'Weekly (Mon)', cron: '0 0 * * 1' },
                          ].map((preset) => (
                            <button
                              key={preset.cron}
                              onClick={() => updateField('syncSchedule', preset.cron)}
                              className={cn(
                                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                                editingIntegration.syncSchedule === preset.cron
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted text-muted-foreground hover:bg-accent',
                              )}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Info Box */}
                  <div className="rounded-lg border border-border bg-muted/50 p-4 flex gap-3">
                    <Info className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>
                        Sync requires the <strong>Cron</strong> module to be installed and active.
                        Field mappings (previous step) determine which data is synchronized.
                      </p>
                      <p>
                        You can always trigger a manual sync from the integration's detail view.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Panel Footer */}
            <div className="shrink-0 border-t border-border px-6 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {configStep > 0 && (
                  <button
                    onClick={() => setConfigStep((s) => s - 1)}
                    className={cn(
                      'inline-flex items-center gap-1 px-3 h-9 rounded-md text-sm font-medium',
                      'border border-border bg-background hover:bg-accent transition-colors',
                    )}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={closeConfig}
                  className={cn(
                    'px-3 h-9 rounded-md text-sm font-medium',
                    'border border-border bg-background hover:bg-accent transition-colors',
                  )}
                >
                  Cancel
                </button>

                {configStep < CONFIG_STEPS.length - 1 ? (
                  <button
                    onClick={() => setConfigStep((s) => s + 1)}
                    className={cn(
                      'inline-flex items-center gap-1 px-4 h-9 rounded-md text-sm font-medium',
                      'bg-primary text-primary-foreground hover:bg-primary/90 transition-colors',
                    )}
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={saveIntegration}
                    disabled={saving}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-4 h-9 rounded-md text-sm font-medium',
                      'bg-primary text-primary-foreground hover:bg-primary/90 transition-colors',
                      'disabled:opacity-50',
                    )}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Save Integration
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
