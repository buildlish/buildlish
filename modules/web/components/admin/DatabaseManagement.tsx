import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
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
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Database,
  Search,
  Play,
  ChevronDown,
  ChevronRight,
  Loader2,
  Table2,
  Boxes,
  Terminal,
  Key,
  Link2,
  Snowflake,
  Clock,
  AlertCircle,
  BookOpen,
  TestTube,
  Send,
  Copy,
  Check,
  Plus,
  Trash2,
  Globe,
  Shield,
  Paperclip,
  Heart,
  Zap,
  Bell,
  Radio,
  Timer,
  ListTodo,
  Code,
  Podcast,
  Server,
  Braces,
  KeyRound,
  Wifi,
  FileCode,
  Layers,
  XCircle,
  LogIn,
  LogOut,
  RefreshCw,
  User,
  FileCode2,
  Cable,
  Webhook as WebhookIcon,
  Video,
  ExternalLink,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

// ── Types ──

interface TableInfo {
  name: string
  rowEstimate: number
  totalSize: string
  tableSize: string
  indexSize: string
  hasModel: boolean
}

interface ColumnInfo {
  name: string
  type: string
  dataType: string
  nullable: boolean
  default: string | null
  maxLength: number | null
  precision: number | null
  scale: number | null
  isPrimary: boolean
  isUnique: boolean
  foreignKey: { table: string; column: string } | null
}

interface IndexInfo {
  name: string
  definition: string
}

interface TableDetail {
  name: string
  rowCount: number
  columns: ColumnInfo[]
  indexes: IndexInfo[]
}

interface ModelInfo {
  tableName: string
  className: string
  fieldCount: number
  fields: {
    name: string
    type: string
    required: boolean
    unique: boolean
    reference: { table: string; field?: string } | null
    translate: boolean
    compute: string | null
    virtual: boolean
  }[]
  options: {
    timestamps: boolean
    softDelete: boolean
    multiTenant: boolean
    audit: boolean
    acl: boolean
  }
}

interface QueryResult {
  columns: string[]
  rows: any[]
  rowCount: number
  duration: number
}

// ── API Docs Types ──

interface ApiEndpointDoc {
  method: string
  path: string
  description: string
  auth: boolean
  requestParams?: { name: string; type: string; required: boolean; description: string }[]
  requestBody?: { contentType: string; example: string }
  response?: { status: number; example: string }
}

interface ApiCategory {
  name: string
  type: string
  description: string
  model?: {
    tableName: string
    className: string
    fields: { name: string; type: string; required: boolean; unique: boolean; reference: any; translate: boolean }[]
    options: { timestamps: boolean; softDelete: boolean; multiTenant: boolean; audit: boolean; acl: boolean }
  }
  info?: any
  endpoints: ApiEndpointDoc[]
}

interface ApiDocsData {
  title: string
  version: string
  basePath: string
  totalEndpoints: number
  categories: ApiCategory[]
}

interface RequestHeader {
  id: string
  key: string
  value: string
}

interface ApiTestResponse {
  status: number
  statusText: string
  headers: Record<string, string>
  body: any
  duration: number
  size: number
}

interface DatabaseManagementProps {
  token: string
}

// ── Helpers ──

function apiFetch(path: string, token: string, options?: RequestInit) {
  return fetch(`/api/admin/database${path}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })
}

// ── Main Component ──

export const DatabaseManagement: React.FC<DatabaseManagementProps> = ({ token }) => {
  const { t } = useTranslation()
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('base.admin.title')}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {t('base.admin.description')}
        </p>
      </div>

      <Tabs defaultValue="tables">
        <TabsList>
          <TabsTrigger value="tables" className="gap-1.5">
            <Table2 className="h-3.5 w-3.5" />
            {t('base.admin.tab_tables')}
          </TabsTrigger>
          <TabsTrigger value="models" className="gap-1.5">
            <Boxes className="h-3.5 w-3.5" />
            {t('base.admin.tab_models')}
          </TabsTrigger>
          <TabsTrigger value="sql" className="gap-1.5">
            <Terminal className="h-3.5 w-3.5" />
            {t('base.admin.tab_sql')}
          </TabsTrigger>
          <TabsTrigger value="api-docs" className="gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            {t('base.admin.tab_api_docs')}
          </TabsTrigger>
          <TabsTrigger value="api-testing" className="gap-1.5">
            <TestTube className="h-3.5 w-3.5" />
            {t('base.admin.tab_api_testing')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tables" className="mt-4">
          <TablesPanel token={token} />
        </TabsContent>
        <TabsContent value="models" className="mt-4">
          <ModelsPanel token={token} />
        </TabsContent>
        <TabsContent value="sql" className="mt-4">
          <SqlConsole token={token} />
        </TabsContent>
        <TabsContent value="api-docs" className="mt-4">
          <ApiDocsPanel token={token} />
        </TabsContent>
        <TabsContent value="api-testing" className="mt-4">
          <ApiTestingPanel token={token} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ── Tables Panel ──

function TablesPanel({ token }: { token: string }) {
  const { t } = useTranslation()
  const [tables, setTables] = useState<TableInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [detail, setDetail] = useState<TableDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    apiFetch('/tables', token)
      .then((r) => r.json())
      .then((d) => { if (d.success) setTables(d.data) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [token])

  const toggleExpand = useCallback(async (name: string) => {
    if (expanded === name) {
      setExpanded(null)
      setDetail(null)
      return
    }
    setExpanded(name)
    setDetail(null)
    setDetailLoading(true)
    try {
      const res = await apiFetch(`/tables/${name}`, token)
      const d = await res.json()
      if (d.success) setDetail(d.data)
    } catch {}
    setDetailLoading(false)
  }, [expanded, token])

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    )
  }

  const filtered = tables.filter((tbl) =>
    tbl.name.toLowerCase().includes(search.toLowerCase())
  )

  const totalRows = tables.reduce((s, tbl) => s + tbl.rowEstimate, 0)

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label={t('base.admin.stat_tables')} value={tables.length} icon={<Table2 className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_total_rows')} value={totalRows.toLocaleString()} icon={<Database className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_with_models')} value={tables.filter((tbl) => tbl.hasModel).length} icon={<Boxes className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_unmanaged')} value={tables.filter((tbl) => !tbl.hasModel).length} icon={<AlertCircle className="h-4 w-4" />} />
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('base.admin.search_tables')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ps-9 h-9"
        />
      </div>

      {/* Table list */}
      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-8" />
              <TableHead>{t('base.admin.col_table_name')}</TableHead>
              <TableHead className="text-end">{t('base.admin.col_rows')}</TableHead>
              <TableHead className="text-end hidden sm:table-cell">{t('base.admin.col_size')}</TableHead>
              <TableHead className="text-end hidden md:table-cell">{t('base.admin.col_index_size')}</TableHead>
              <TableHead className="text-center">{t('base.admin.col_model')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  {t('base.admin.no_tables')}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((tbl) => (
                <React.Fragment key={tbl.name}>
                  <TableRow
                    className="cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => toggleExpand(tbl.name)}
                  >
                    <TableCell className="w-8 px-3">
                      {expanded === tbl.name
                        ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{tbl.name}</TableCell>
                    <TableCell className="text-end tabular-nums">{tbl.rowEstimate.toLocaleString()}</TableCell>
                    <TableCell className="text-end hidden sm:table-cell text-muted-foreground">{tbl.totalSize}</TableCell>
                    <TableCell className="text-end hidden md:table-cell text-muted-foreground">{tbl.indexSize}</TableCell>
                    <TableCell className="text-center">
                      {tbl.hasModel
                        ? <Badge variant="default" className="text-xs">{t('base.field.yes')}</Badge>
                        : <Badge variant="secondary" className="text-xs">{t('base.field.no')}</Badge>}
                    </TableCell>
                  </TableRow>
                  {expanded === tbl.name && (
                    <TableRow>
                      <TableCell colSpan={6} className="p-0 bg-muted/20">
                        <TableDetailView detail={detail} loading={detailLoading} />
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

// ── Table Detail (Expanded Row) ──

function TableDetailView({ detail, loading }: { detail: TableDetail | null; loading: boolean }) {
  const { t } = useTranslation()
  if (loading) {
    return (
      <div className="p-4 space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    )
  }

  if (!detail) return null

  return (
    <div className="p-4 space-y-4">
      {/* Row count */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t('base.admin.exact_row_count')}</span>
        <span className="font-semibold tabular-nums">{detail.rowCount.toLocaleString()}</span>
      </div>

      {/* Columns */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          {t('base.admin.columns_count', { count: detail.columns.length })}
        </h4>
        <div className="border rounded-md overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-xs">{t('base.admin.col_column')}</TableHead>
                <TableHead className="text-xs">{t('base.admin.col_type')}</TableHead>
                <TableHead className="text-xs text-center">{t('base.admin.col_nullable')}</TableHead>
                <TableHead className="text-xs">{t('base.admin.col_default')}</TableHead>
                <TableHead className="text-xs">{t('base.admin.col_constraints')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detail.columns.map((col) => (
                <TableRow key={col.name}>
                  <TableCell className="font-mono text-xs py-1.5">{col.name}</TableCell>
                  <TableCell className="text-xs py-1.5">
                    <span className="text-muted-foreground">{col.type}</span>
                    {col.maxLength && <span className="text-muted-foreground/60">({col.maxLength})</span>}
                  </TableCell>
                  <TableCell className="text-center text-xs py-1.5">
                    {col.nullable ? <span className="text-muted-foreground">{t('base.field.yes').toLowerCase()}</span> : <span className="font-medium">{t('base.field.no').toLowerCase()}</span>}
                  </TableCell>
                  <TableCell className="text-xs py-1.5 font-mono text-muted-foreground max-w-[200px] truncate">
                    {col.default || '—'}
                  </TableCell>
                  <TableCell className="py-1.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      {col.isPrimary && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0 h-5 gap-0.5">
                          <Key className="h-2.5 w-2.5" />PK
                        </Badge>
                      )}
                      {col.isUnique && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-5 gap-0.5">
                          <Snowflake className="h-2.5 w-2.5" />UQ
                        </Badge>
                      )}
                      {col.foreignKey && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 gap-0.5">
                          <Link2 className="h-2.5 w-2.5" />{col.foreignKey.table}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Indexes */}
      {detail.indexes.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            {t('base.admin.indexes_count', { count: detail.indexes.length })}
          </h4>
          <div className="space-y-1">
            {detail.indexes.map((idx) => (
              <div key={idx.name} className="text-xs font-mono text-muted-foreground bg-muted/40 rounded px-3 py-1.5">
                {idx.definition}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Models Panel ──

function ModelsPanel({ token }: { token: string }) {
  const { t } = useTranslation()
  const [models, setModels] = useState<ModelInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    apiFetch('/models', token)
      .then((r) => r.json())
      .then((d) => { if (d.success) setModels(d.data) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [token])

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 9 }).map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    )
  }

  const filtered = models.filter(
    (m) =>
      m.tableName.toLowerCase().includes(search.toLowerCase()) ||
      m.className.toLowerCase().includes(search.toLowerCase())
  )

  const selectedModel = selected ? models.find((m) => m.tableName === selected) : null

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label={t('base.admin.stat_models')} value={models.length} icon={<Boxes className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_total_fields')} value={models.reduce((s, m) => s + m.fieldCount, 0)} icon={<Table2 className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_with_acl')} value={models.filter((m) => m.options.acl).length} icon={<Key className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_with_audit')} value={models.filter((m) => m.options.audit).length} icon={<Clock className="h-4 w-4" />} />
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('base.admin.search_models')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ps-9 h-9"
        />
      </div>

      <div className="flex gap-4 flex-col lg:flex-row">
        {/* Card grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 self-start">
          {filtered.map((m) => (
            <Card
              key={m.tableName}
              className={cn(
                'cursor-pointer transition-all hover:shadow-md',
                selected === m.tableName && 'ring-2 ring-primary'
              )}
              onClick={() => setSelected(selected === m.tableName ? null : m.tableName)}
            >
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-sm">{m.className}</p>
                    <p className="text-xs font-mono text-muted-foreground">{m.tableName}</p>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {t('base.admin.fields_count', { count: m.fieldCount })}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1">
                  {m.options.timestamps && <MicroBadge>timestamps</MicroBadge>}
                  {m.options.softDelete && <MicroBadge>soft-delete</MicroBadge>}
                  {m.options.multiTenant && <MicroBadge>multi-tenant</MicroBadge>}
                  {m.options.acl && <MicroBadge>acl</MicroBadge>}
                  {m.options.audit && <MicroBadge>audit</MicroBadge>}
                </div>
              </CardContent>
            </Card>
          ))}
          {filtered.length === 0 && (
            <p className="text-sm text-muted-foreground col-span-2 text-center py-8">{t('base.admin.no_models')}</p>
          )}
        </div>

        {/* Detail sidebar */}
        {selectedModel && (
          <div className="lg:w-[420px] shrink-0">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Boxes className="h-4 w-4" />
                  {selectedModel.className}
                </CardTitle>
                <p className="text-xs font-mono text-muted-foreground">{selectedModel.tableName}</p>
              </CardHeader>
              <CardContent>
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead className="text-xs">{t('base.admin.col_field')}</TableHead>
                        <TableHead className="text-xs">{t('base.admin.col_type')}</TableHead>
                        <TableHead className="text-xs">{t('base.admin.col_flags')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedModel.fields.map((f) => (
                        <TableRow key={f.name}>
                          <TableCell className="font-mono text-xs py-1.5">{f.name}</TableCell>
                          <TableCell className="text-xs py-1.5 text-muted-foreground">{f.type}</TableCell>
                          <TableCell className="py-1.5">
                            <div className="flex items-center gap-1 flex-wrap">
                              {f.required && <MicroBadge className="bg-destructive/10 text-destructive">req</MicroBadge>}
                              {f.unique && <MicroBadge>uniq</MicroBadge>}
                              {f.reference && <MicroBadge className="bg-blue-500/10 text-blue-600">FK→{f.reference.table}</MicroBadge>}
                              {f.translate && <MicroBadge className="bg-purple-500/10 text-purple-600">i18n</MicroBadge>}
                              {f.compute && <MicroBadge className="bg-amber-500/10 text-amber-600">computed</MicroBadge>}
                              {f.virtual && <MicroBadge className="bg-emerald-500/10 text-emerald-600">virtual</MicroBadge>}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

// ── SQL Console ──

function SqlConsole({ token }: { token: string }) {
  const { t } = useTranslation()
  const [sql, setSql] = useState('SELECT tablename FROM pg_tables WHERE schemaname = \'public\' LIMIT 20;')
  const [result, setResult] = useState<QueryResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [running, setRunning] = useState(false)

  const execute = useCallback(async () => {
    if (!sql.trim()) return
    setRunning(true)
    setError(null)
    setResult(null)

    try {
      const res = await apiFetch('/query', token, {
        method: 'POST',
        body: JSON.stringify({ sql: sql.trim() }),
      })
      const d = await res.json()
      if (d.success) {
        setResult(d.data)
      } else {
        setError(d.error)
      }
    } catch (err: any) {
      setError(err.message || t('base.admin.network_error'))
    }
    setRunning(false)
  }, [sql, token])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      execute()
    }
  }

  return (
    <div className="space-y-4">
      {/* Editor */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <textarea
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full h-32 font-mono text-sm bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
            placeholder={t('base.admin.sql_placeholder')}
            spellCheck={false}
          />
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              <kbd className="px-1.5 py-0.5 rounded border bg-muted text-[10px] font-mono">{t('base.admin.ctrl_enter')}</kbd> {t('base.admin.sql_hint')}
            </p>
            <Button onClick={execute} disabled={running || !sql.trim()} size="sm" className="gap-1.5">
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {t('base.admin.execute')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <pre className="whitespace-pre-wrap font-mono text-xs">{error}</pre>
        </div>
      )}

      {/* Results */}
      {result && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">
                {t('base.admin.results')}
              </CardTitle>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{result.rowCount !== 1 ? t('base.admin.rows_count', { count: result.rowCount }) : t('base.admin.row_count', { count: result.rowCount })}</span>
                <span>{result.duration}ms</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {result.rows.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                {t('base.admin.no_rows')}
              </p>
            ) : (
              <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      {result.columns.map((col) => (
                        <TableHead key={col} className="text-xs font-mono whitespace-nowrap">
                          {col}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.map((row, i) => (
                      <TableRow key={i}>
                        {result.columns.map((col) => (
                          <TableCell key={col} className="text-xs font-mono py-1.5 whitespace-nowrap max-w-[300px] truncate">
                            {formatCellValue(row[col])}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ── API Docs Panel ──

const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  POST: 'bg-blue-500/15 text-blue-700 dark:text-blue-400',
  PUT: 'bg-orange-500/15 text-orange-700 dark:text-orange-400',
  PATCH: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  DELETE: 'bg-red-500/15 text-red-700 dark:text-red-400',
  WS: 'bg-purple-500/15 text-purple-700 dark:text-purple-400',
}

function MethodBadge({ method }: { method: string }) {
  return (
    <span className={cn(
      'inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold tracking-wider font-mono shrink-0',
      METHOD_COLORS[method] || 'bg-muted text-muted-foreground'
    )}>
      {method}
    </span>
  )
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  model: <Boxes className="h-4 w-4" />,
  auth: <Shield className="h-4 w-4" />,
  admin: <Globe className="h-4 w-4" />,
  attachment: <Paperclip className="h-4 w-4" />,
  health: <Heart className="h-4 w-4" />,
  graphql: <Code className="h-4 w-4" />,
  websocket: <Radio className="h-4 w-4" />,
  webhook: <Send className="h-4 w-4" />,
  event_bus: <Zap className="h-4 w-4" />,
  notification: <Bell className="h-4 w-4" />,
  queue: <ListTodo className="h-4 w-4" />,
  cron: <Timer className="h-4 w-4" />,
  sse: <Podcast className="h-4 w-4" />,
  grpc: <Server className="h-4 w-4" />,
  jsonrpc: <Braces className="h-4 w-4" />,
  oauth2: <KeyRound className="h-4 w-4" />,
  mqtt: <Wifi className="h-4 w-4" />,
  soap: <FileCode className="h-4 w-4" />,
  batch: <Layers className="h-4 w-4" />,
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2 text-xs">
      <span className="font-medium text-muted-foreground min-w-[80px]">{label}:</span>
      <span className="font-mono text-foreground">{value}</span>
    </div>
  )
}

function CategoryInfoPanel({ category }: { category: ApiCategory }) {
  const info = category.info
  if (!info) return null

  return (
    <div className="space-y-4">
      {/* GraphQL */}
      {category.type === 'graphql' && (
        <>
          {info.sdlExcerpt && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Schema Pattern</h4>
              <pre className="text-xs font-mono bg-muted/50 rounded-md p-3 overflow-x-auto whitespace-pre-wrap">{info.sdlExcerpt}</pre>
            </div>
          )}
          {info.customScalars && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Custom Scalars</h4>
              <div className="flex gap-1.5 flex-wrap">
                {info.customScalars.map((s: string) => (
                  <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">{s}</Badge>
                ))}
              </div>
            </div>
          )}
          {info.notes && <p className="text-xs text-muted-foreground">{info.notes}</p>}
        </>
      )}

      {/* WebSocket */}
      {category.type === 'websocket' && (
        <>
          <div className="space-y-1">
            <InfoRow label="Transport" value={info.transport} />
            <InfoRow label="Path" value={info.path} />
            <InfoRow label="Auth" value={info.authMethod} />
          </div>
          {info.events?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Events</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Event</TableHead>
                    <TableHead className="text-xs">Direction</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.events.map((e: any) => (
                      <TableRow key={e.name}>
                        <TableCell className="text-xs font-mono py-1.5">{e.name}</TableCell>
                        <TableCell className="text-xs py-1.5"><Badge variant="secondary" className="text-[10px] px-1.5 py-0">{e.direction}</Badge></TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{e.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          {info.serverMethods?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Server Methods</h4>
              <div className="space-y-1.5">
                {info.serverMethods.map((m: any) => (
                  <div key={m.name}>
                    <code className="text-[11px] font-mono text-foreground">{m.name}</code>
                    <p className="text-xs text-muted-foreground">{m.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {info.connectionExample && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Connection Example</h4>
              <pre className="text-xs font-mono bg-muted/50 rounded-md p-3 overflow-x-auto whitespace-pre-wrap">{info.connectionExample}</pre>
            </div>
          )}
        </>
      )}

      {/* Webhooks */}
      {category.type === 'webhook' && (
        <>
          {info.eventPatterns?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Event Pattern Matching</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Pattern</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.eventPatterns.map((p: any) => (
                      <TableRow key={p.pattern}>
                        <TableCell className="text-xs font-mono py-1.5">{p.pattern}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{p.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          {info.signing && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Signature Verification</h4>
              <div className="space-y-1">
                <InfoRow label="Algorithm" value={info.signing.algorithm} />
                <InfoRow label="Header" value={info.signing.header} />
                <InfoRow label="Format" value={info.signing.format} />
              </div>
            </div>
          )}
          {info.headers?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Request Headers</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Header</TableHead>
                    <TableHead className="text-xs">Value</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.headers.map((h: any) => (
                      <TableRow key={h.name}>
                        <TableCell className="text-xs font-mono py-1.5">{h.name}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{h.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          {info.payload && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Payload Structure</h4>
              <pre className="text-xs font-mono bg-muted/50 rounded-md p-3 overflow-x-auto whitespace-pre-wrap">{info.payload}</pre>
            </div>
          )}
          {info.retry && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Retry Behavior</h4>
              <div className="space-y-1">
                <InfoRow label="Max Retries" value={String(info.retry.maxRetries)} />
                <InfoRow label="Strategy" value={info.retry.strategy} />
                <InfoRow label="Formula" value={info.retry.formula} />
                <InfoRow label="Default" value={info.retry.defaultDelay} />
              </div>
            </div>
          )}
        </>
      )}

      {/* Event Bus */}
      {category.type === 'event_bus' && (
        <>
          {info.api?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">API</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Method</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.api.map((a: any) => (
                      <TableRow key={a.method}>
                        <TableCell className="text-xs font-mono py-1.5 whitespace-nowrap">{a.method}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{a.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          {info.domainEvents?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Domain Events</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Domain</TableHead>
                    <TableHead className="text-xs">Events</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.domainEvents.map((d: any) => (
                      <TableRow key={d.domain}>
                        <TableCell className="text-xs font-mono py-1.5">{d.domain}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{d.name}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          {info.autoEvents && <p className="text-xs text-muted-foreground">{info.autoEvents}</p>}
          {info.payloadShape && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Payload Shape</h4>
              <pre className="text-xs font-mono bg-muted/50 rounded-md p-3">{info.payloadShape}</pre>
            </div>
          )}
        </>
      )}

      {/* Generic renderer for all other category types */}
      {!['graphql', 'websocket', 'webhook', 'event_bus'].includes(category.type) && (
        <>
          {/* Status badge for planned APIs */}
          {info.status === 'planned' && (
            <Badge variant="outline" className="text-[10px] w-fit">Planned</Badge>
          )}

          {/* Protocol info */}
          {info.protocol && <InfoRow label="Protocol" value={info.protocol} />}

          {/* Channels / Job Types / Grant Types / QoS / Use Cases — any named+described list */}
          {(info.channels || info.jobTypes || info.grantTypes || info.qosLevels || info.useCases || info.tokenTypes || info.scopes) && (
            <>
              {[
                { data: info.channels, title: 'Channels', keyField: 'name' },
                { data: info.jobTypes, title: 'Job Types', keyField: 'type' },
                { data: info.grantTypes, title: 'Grant Types', keyField: 'type' },
                { data: info.qosLevels, title: 'QoS Levels', keyField: 'level' },
                { data: info.tokenTypes, title: 'Token Types', keyField: 'type' },
                { data: info.scopes, title: 'Scopes', keyField: 'scope' },
                { data: info.useCases, title: 'Use Cases', keyField: 'name' },
              ].filter(s => s.data?.length > 0).map(section => (
                <div key={section.title}>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{section.title}</h4>
                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader><TableRow className="bg-muted/30">
                        <TableHead className="text-xs">{section.title === 'QoS Levels' ? 'Level' : section.keyField === 'type' ? 'Type' : 'Name'}</TableHead>
                        <TableHead className="text-xs">Description</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {section.data.map((item: any) => (
                          <TableRow key={item[section.keyField]}>
                            <TableCell className="text-xs font-mono py-1.5">{item.name || item.type || item.scope || item.level}</TableCell>
                            <TableCell className="text-xs py-1.5 text-muted-foreground">{item.description}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Topic patterns (MQTT) */}
          {info.topicPatterns?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Topic Patterns</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Topic</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.topicPatterns.map((t: any) => (
                      <TableRow key={t.topic}>
                        <TableCell className="text-xs font-mono py-1.5 whitespace-nowrap">{t.topic}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{t.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Operations (SOAP) */}
          {info.operations?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Operations</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Operation</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.operations.map((op: any) => (
                      <TableRow key={op.operation}>
                        <TableCell className="text-xs font-mono py-1.5">{op.operation}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{op.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Methods (JSON-RPC) */}
          {info.methods?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Methods</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Method</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.methods.map((m: any) => (
                      <TableRow key={m.method}>
                        <TableCell className="text-xs font-mono py-1.5">{m.method}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{m.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Standard errors (JSON-RPC) */}
          {info.standardErrors?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Standard Errors</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Code</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.standardErrors.map((e: any) => (
                      <TableRow key={e.code}>
                        <TableCell className="text-xs font-mono py-1.5">{e.code}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{e.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Existing bulk endpoints (Batch API) */}
          {info.existingBulk?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Existing Bulk Endpoints</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Endpoint</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.existingBulk.map((b: any) => (
                      <TableRow key={b.endpoint}>
                        <TableCell className="text-xs font-mono py-1.5 whitespace-nowrap">{b.endpoint}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{b.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Comparison table (gRPC) */}
          {info.comparison && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Comparison</h4>
              <div className="space-y-1">
                {Object.entries(info.comparison).map(([k, v]) => (
                  <InfoRow key={k} label={k} value={v as string} />
                ))}
              </div>
            </div>
          )}

          {/* Service API */}
          {info.serviceApi?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Service API</h4>
              <div className="space-y-1.5">
                {info.serviceApi.map((s: any) => (
                  <div key={s.method}>
                    <code className="text-[11px] font-mono text-foreground">{s.method}</code>
                    <p className="text-xs text-muted-foreground">{s.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Statuses */}
          {info.statuses?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Statuses</h4>
              <div className="flex gap-1.5 flex-wrap">
                {info.statuses.map((s: string) => (
                  <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">{s}</Badge>
                ))}
              </div>
            </div>
          )}

          {/* Custom scalars */}
          {info.customScalars?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Custom Scalars</h4>
              <div className="flex gap-1.5 flex-wrap">
                {info.customScalars.map((s: string) => (
                  <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">{s}</Badge>
                ))}
              </div>
            </div>
          )}

          {/* Features list */}
          {info.features?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Features</h4>
              <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                {info.features.map((f: string, i: number) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          )}

          {/* Code blocks: servicePattern, envelope, requestFormat, responseFormat, errorFormat */}
          {[
            { data: info.servicePattern, title: 'Service Pattern' },
            { data: info.envelope, title: 'SOAP Envelope' },
            { data: info.requestFormat, title: 'Request Format' },
            { data: info.responseFormat, title: 'Response Format' },
            { data: info.errorFormat, title: 'Error Format' },
            { data: info.format, title: 'Stream Format' },
            { data: info.enqueueApi, title: 'Enqueue API' },
          ].filter(s => s.data).map(section => (
            <div key={section.title}>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{section.title}</h4>
              <pre className="text-xs font-mono bg-muted/50 rounded-md p-3 overflow-x-auto whitespace-pre-wrap">{section.data}</pre>
            </div>
          ))}

          {/* Cron syntax */}
          {info.cronSyntax && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Cron Syntax</h4>
              <p className="text-xs text-muted-foreground mb-2 font-mono">{info.cronSyntax.format}</p>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Expression</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {info.cronSyntax.examples.map((e: any) => (
                      <TableRow key={e.expression}>
                        <TableCell className="text-xs font-mono py-1.5">{e.expression}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{e.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {info.cronSyntax.supported && <p className="text-xs text-muted-foreground mt-1">Supported: {info.cronSyntax.supported}</p>}
            </div>
          )}

          {/* SSE / SOAP headers (object form) */}
          {info.headers && typeof info.headers === 'object' && !Array.isArray(info.headers) && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Headers</h4>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Header</TableHead>
                    <TableHead className="text-xs">Value</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {Object.entries(info.headers).map(([k, v]) => (
                      <TableRow key={k}>
                        <TableCell className="text-xs font-mono py-1.5">{k}</TableCell>
                        <TableCell className="text-xs py-1.5 text-muted-foreground">{v as string}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Misc string fields */}
          {info.tickInterval && <InfoRow label="Tick Interval" value={info.tickInterval} />}
          {info.specification && <InfoRow label="Specification" value={info.specification} />}
          {info.wellKnown && <InfoRow label="Discovery" value={info.wellKnown} />}
          {info.wsdl && <InfoRow label="WSDL" value={info.wsdl} />}
          {info.pkce && <p className="text-xs text-muted-foreground">{info.pkce}</p>}
          {info.batchSupport && <p className="text-xs text-muted-foreground">{info.batchSupport}</p>}
          {info.integration && <p className="text-xs text-muted-foreground">{info.integration}</p>}
          {info.templates && <p className="text-xs text-muted-foreground">{info.templates}</p>}
          {info.preferences && <p className="text-xs text-muted-foreground">{info.preferences}</p>}
          {info.notes && <p className="text-xs text-muted-foreground italic">{info.notes}</p>}
        </>
      )}
    </div>
  )
}

function ApiDocsPanel({ token }: { token: string }) {
  const { t } = useTranslation()
  const [data, setData] = useState<ApiDocsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set())
  const [selectedEp, setSelectedEp] = useState<{ catIdx: number; epIdx: number } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    apiFetch('/api-docs', token)
      .then((r) => r.json())
      .then((d) => { if (d.success) setData(d.data) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [token])

  const toggleCat = (name: string) => {
    setExpandedCats((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name); else next.add(name)
      return next
    })
  }

  const copyPath = (path: string) => {
    navigator.clipboard.writeText(path)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
      </div>
    )
  }

  if (!data) return <p className="text-sm text-muted-foreground text-center py-8">{t('base.admin.api_docs_failed')}</p>

  const lowerSearch = search.toLowerCase()
  const filteredCats = data.categories
    .map((cat) => {
      if (!search) return cat
      const nameMatch = cat.name.toLowerCase().includes(lowerSearch)
      const filteredEndpoints = cat.endpoints.filter(
        (ep) => ep.path.toLowerCase().includes(lowerSearch) || ep.description.toLowerCase().includes(lowerSearch) || ep.method.toLowerCase().includes(lowerSearch)
      )
      if (nameMatch) return cat
      if (filteredEndpoints.length > 0) return { ...cat, endpoints: filteredEndpoints }
      return null
    })
    .filter(Boolean) as ApiCategory[]

  const modelCount = data.categories.filter((c) => c.type === 'model').length
  const authCount = data.categories.find((c) => c.type === 'auth')?.endpoints.length || 0
  const adminCount = data.categories.find((c) => c.type === 'admin')?.endpoints.length || 0

  const selectedEndpoint = selectedEp
    ? filteredCats[selectedEp.catIdx]?.endpoints[selectedEp.epIdx]
    : null
  const selectedCategory = selectedEp ? filteredCats[selectedEp.catIdx] : null

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label={t('base.admin.stat_models')} value={modelCount} icon={<Boxes className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_total_endpoints')} value={data.totalEndpoints} icon={<Globe className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_auth_routes')} value={authCount} icon={<Shield className="h-4 w-4" />} />
        <StatCard label={t('base.admin.stat_admin_routes')} value={adminCount} icon={<Key className="h-4 w-4" />} />
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('base.admin.search_endpoints')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ps-9 h-9"
        />
      </div>

      <div className="flex gap-4 flex-col lg:flex-row lg:h-[calc(100vh-20rem)]">
        {/* Left: Category accordion */}
        <div className="flex-1 space-y-1 min-w-0 lg:overflow-y-auto lg:pe-1">
          {filteredCats.map((cat, catIdx) => {
            const isOpen = expandedCats.has(cat.name)
            const hasEndpoints = cat.endpoints.length > 0
            return (
              <div key={cat.name} className="border rounded-lg overflow-hidden">
                <button
                  onClick={() => {
                    if (hasEndpoints) {
                      toggleCat(cat.name)
                    }
                    // For categories with info (especially those with no endpoints), select the category
                    if (cat.info) {
                      setSelectedEp({ catIdx, epIdx: -1 })
                    }
                  }}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors',
                    selectedEp?.catIdx === catIdx && selectedEp?.epIdx === -1 && !hasEndpoints && 'bg-primary/5'
                  )}
                >
                  {hasEndpoints
                    ? (isOpen ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />)
                    : <span className="h-3.5 w-3.5 shrink-0" />
                  }
                  <span className="text-muted-foreground">{CATEGORY_ICONS[cat.type]}</span>
                  <span className="truncate">{cat.name}</span>
                  {hasEndpoints
                    ? <Badge variant="secondary" className="text-[10px] ms-auto shrink-0">{cat.endpoints.length}</Badge>
                    : cat.info && <Badge variant="outline" className="text-[10px] ms-auto shrink-0">info</Badge>
                  }
                </button>
                {isOpen && hasEndpoints && (
                  <div className="border-t bg-muted/20">
                    {cat.endpoints.map((ep, epIdx) => (
                      <button
                        key={`${ep.method}-${ep.path}`}
                        onClick={() => setSelectedEp({ catIdx, epIdx })}
                        className={cn(
                          'w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted/40 transition-colors text-start',
                          selectedEp?.catIdx === catIdx && selectedEp?.epIdx === epIdx && 'bg-primary/5 border-s-2 border-s-primary'
                        )}
                      >
                        <MethodBadge method={ep.method} />
                        <span className="font-mono truncate text-muted-foreground">{ep.path}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          {filteredCats.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">{t('base.admin.no_endpoints')}</p>
          )}
        </div>

        {/* Right: Endpoint detail / Category info */}
        {selectedCategory && (selectedEndpoint || selectedCategory.info) && (
          <div className="lg:w-[440px] shrink-0 lg:overflow-y-auto lg:pe-1">
            <Card>
              <CardHeader className="pb-3">
                {selectedEndpoint ? (
                  <>
                    <div className="flex items-center gap-2">
                      <MethodBadge method={selectedEndpoint.method} />
                      <code className="text-sm font-mono truncate flex-1">{selectedEndpoint.path}</code>
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => copyPath(selectedEndpoint.path)}>
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{selectedEndpoint.description}</p>
                    <div className="flex gap-2 mt-2">
                      {selectedEndpoint.auth
                        ? <MicroBadge className="bg-amber-500/10 text-amber-600">{t('base.admin.auth_required')}</MicroBadge>
                        : <MicroBadge className="bg-emerald-500/10 text-emerald-600">{t('base.admin.public')}</MicroBadge>}
                      {selectedEndpoint.response && (
                        <MicroBadge>{t('base.admin.status_code', { status: selectedEndpoint.response.status })}</MicroBadge>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{CATEGORY_ICONS[selectedCategory.type]}</span>
                      <span className="text-sm font-medium">{selectedCategory.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{selectedCategory.description}</p>
                  </>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Endpoint-specific sections */}
                {selectedEndpoint && (
                  <>
                    {/* Request params */}
                    {selectedEndpoint.requestParams && selectedEndpoint.requestParams.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{t('base.admin.query_parameters')}</h4>
                        <div className="border rounded-md overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/30">
                                <TableHead className="text-xs">{t('base.admin.col_name')}</TableHead>
                                <TableHead className="text-xs">{t('base.admin.col_type')}</TableHead>
                                <TableHead className="text-xs">{t('base.admin.col_description')}</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {selectedEndpoint.requestParams.map((p) => (
                                <TableRow key={p.name}>
                                  <TableCell className="text-xs font-mono py-1.5">
                                    {p.name}
                                    {p.required && <span className="text-destructive ms-0.5">*</span>}
                                  </TableCell>
                                  <TableCell className="text-xs py-1.5 text-muted-foreground">{p.type}</TableCell>
                                  <TableCell className="text-xs py-1.5 text-muted-foreground">{p.description}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {/* Request body */}
                    {selectedEndpoint.requestBody && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                          {t('base.admin.request_body')} <span className="font-normal">({selectedEndpoint.requestBody.contentType})</span>
                        </h4>
                        <pre className="text-xs font-mono bg-muted/50 rounded-md p-3 overflow-x-auto whitespace-pre-wrap">
                          {selectedEndpoint.requestBody.example}
                        </pre>
                      </div>
                    )}

                    {/* Response */}
                    {selectedEndpoint.response && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{t('base.admin.response')}</h4>
                        <pre className="text-xs font-mono bg-muted/50 rounded-md p-3 overflow-x-auto whitespace-pre-wrap">
                          {selectedEndpoint.response.example}
                        </pre>
                      </div>
                    )}

                    {/* Model schema */}
                    {selectedCategory.model && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                          {t('base.admin.model_schema', { name: selectedCategory.model.className })}
                        </h4>
                        <ScrollArea className="max-h-[300px]">
                          <div className="border rounded-md overflow-hidden">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-muted/30">
                                  <TableHead className="text-xs">{t('base.admin.col_field')}</TableHead>
                                  <TableHead className="text-xs">{t('base.admin.col_type')}</TableHead>
                                  <TableHead className="text-xs">{t('base.admin.col_flags')}</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {selectedCategory.model.fields.map((f) => (
                                  <TableRow key={f.name}>
                                    <TableCell className="font-mono text-xs py-1.5">{f.name}</TableCell>
                                    <TableCell className="text-xs py-1.5 text-muted-foreground">{f.type}</TableCell>
                                    <TableCell className="py-1.5">
                                      <div className="flex items-center gap-1 flex-wrap">
                                        {f.required && <MicroBadge className="bg-destructive/10 text-destructive">req</MicroBadge>}
                                        {f.unique && <MicroBadge>uniq</MicroBadge>}
                                        {f.reference && <MicroBadge className="bg-blue-500/10 text-blue-600">FK</MicroBadge>}
                                        {f.translate && <MicroBadge className="bg-purple-500/10 text-purple-600">i18n</MicroBadge>}
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </>
                )}

                {/* Category info panel */}
                {selectedCategory.info && <CategoryInfoPanel category={selectedCategory} />}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

// ── API Testing Panel ──

const RPC_METHODS = [
  { method: 'model.search', desc: 'Search records', template: '{\n  "model": "companies",\n  "domain": [],\n  "limit": 10\n}' },
  { method: 'model.read', desc: 'Read record(s) by ID', template: '{\n  "model": "companies",\n  "ids": ["uuid"]\n}' },
  { method: 'model.create', desc: 'Create a new record', template: '{\n  "model": "companies",\n  "values": { "name": "New Company" }\n}' },
  { method: 'model.write', desc: 'Update existing records', template: '{\n  "model": "companies",\n  "ids": ["uuid"],\n  "values": { "name": "Updated" }\n}' },
  { method: 'model.unlink', desc: 'Delete records', template: '{\n  "model": "companies",\n  "ids": ["uuid"]\n}' },
  { method: 'model.execute', desc: 'Execute server action', template: '{\n  "model": "companies",\n  "method": "action_name",\n  "ids": ["uuid"]\n}' },
  { method: 'model.search_count', desc: 'Count matching records', template: '{\n  "model": "companies",\n  "domain": []\n}' },
  { method: 'model.fields_get', desc: 'Get field definitions', template: '{\n  "model": "companies"\n}' },
]

const GQL_TEMPLATES: Record<string, string> = {
  query: 'query {\n  all_companies(limit: 10) {\n    id\n    name\n  }\n}',
  mutation: 'mutation {\n  create_companies(input: { name: "New Company" }) {\n    id\n    name\n  }\n}',
  subscription: 'subscription {\n  onCompanyCreated {\n    id\n    name\n  }\n}',
}

function parseGqlSchema(sdl: string): { name: string; fields: string[] }[] {
  const types: { name: string; fields: string[] }[] = []
  const typeRegex = /type\s+(\w+)\s*\{([^}]+)\}/g
  let match
  while ((match = typeRegex.exec(sdl)) !== null) {
    const fields = (match[2] || '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
    types.push({ name: match[1] || '', fields })
  }
  return types
}

function ApiTestingPanel({ token }: { token: string }) {
  const { t } = useTranslation()
  const [protocol, setProtocol] = useState<'rest' | 'graphql' | 'websocket' | 'jsonrpc' | 'batch' | 'sse' | 'oauth2' | 'auth' | 'soap' | 'grpc' | 'webhook' | 'webrtc'>('rest')

  // ── Shared auth state ──
  const [authMode, setAuthMode] = useState<'bearer' | 'none'>('bearer')
  const [authToken, setAuthToken] = useState(token)
  const [authUsername, setAuthUsername] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [copiedToken, setCopiedToken] = useState(false)

  // ── Shared response state ──
  const [response, setResponse] = useState<ApiTestResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [responseTab, setResponseTab] = useState<'body' | 'headers'>('body')
  const [copiedRes, setCopiedRes] = useState(false)

  // ── REST state ──
  const [method, setMethod] = useState('GET')
  const [url, setUrl] = useState('/api/v1/')
  const [headers, setHeaders] = useState<RequestHeader[]>([
    { id: '2', key: 'Content-Type', value: 'application/json' },
  ])
  const [body, setBody] = useState('')
  const [history, setHistory] = useState<{ protocol: string; label: string; status: number; duration: number; ts: number }[]>([])
  const [showHistory, setShowHistory] = useState(false)

  // ── GraphQL state ──
  const [gqlOperation, setGqlOperation] = useState<'query' | 'mutation' | 'subscription'>('query')
  const [gqlQuery, setGqlQuery] = useState('query {\n  all_companies(limit: 10) {\n    id\n    name\n  }\n}')
  const [gqlVars, setGqlVars] = useState('')
  const [gqlSchema, setGqlSchema] = useState('')
  const [gqlSchemaTypes, setGqlSchemaTypes] = useState<{ name: string; fields: string[] }[]>([])
  const [expandedGqlTypes, setExpandedGqlTypes] = useState<Set<string>>(new Set())

  // ── WebSocket state ──
  const [wsUrl, setWsUrl] = useState(`ws://${window.location.host}/socket.io/?EIO=4&transport=websocket`)
  const [wsConnected, setWsConnected] = useState(false)
  const [wsMessage, setWsMessage] = useState('')
  const [wsLog, setWsLog] = useState<{ dir: 'in' | 'out' | 'sys'; msg: string; ts: number }[]>([])
  const wsRef = useRef<WebSocket | null>(null)

  // ── JSON-RPC state ──
  const [rpcMethod, setRpcMethod] = useState('model.search')
  const [rpcParams, setRpcParams] = useState('{\n  "model": "companies",\n  "domain": [],\n  "limit": 10\n}')

  // ── Batch API state ──
  const [batchRequests, setBatchRequests] = useState('{\n  "requests": [\n    { "id": "1", "method": "GET", "path": "/api/v1/companies" },\n    { "id": "2", "method": "GET", "path": "/api/v1/users" }\n  ]\n}')

  // ── SSE state ──
  const [sseModels, setSseModels] = useState('*')
  const [sseConnected, setSseConnected] = useState(false)
  const [sseLog, setSseLog] = useState<{ event: string; data: string; ts: number }[]>([])
  const sseRef = useRef<EventSource | null>(null)

  // ── SOAP state ──
  const [soapTable, setSoapTable] = useState('companies')
  const [soapOperation, setSoapOperation] = useState('List')
  const [soapParams, setSoapParams] = useState('{}')

  // ── gRPC state ──
  const [grpcTable, setGrpcTable] = useState('companies')
  const [grpcOp, setGrpcOp] = useState('findAll')
  const [grpcPayload, setGrpcPayload] = useState('{ "options": { "limit": 5 } }')

  // ── Webhook state ──
  const [whEvent, setWhEvent] = useState('test:event')
  const [whPayload, setWhPayload] = useState('{ "hello": "world" }')

  // ── WebRTC state ──
  const [rtcRoom, setRtcRoom] = useState('demo-room')
  const [rtcConnected, setRtcConnected] = useState(false)
  const [rtcLog, setRtcLog] = useState<{ dir: 'in' | 'out' | 'sys'; msg: string; ts: number }[]>([])
  const rtcRef = useRef<any>(null)

  // ── OAuth2 state ──
  const [oauth2ClientId, setOauth2ClientId] = useState('')
  const [oauth2ClientSecret, setOauth2ClientSecret] = useState('')
  const [oauth2GrantType, setOauth2GrantType] = useState<'client_credentials' | 'refresh_token'>('client_credentials')
  const [oauth2Scope, setOauth2Scope] = useState('read write')
  const [oauth2RefreshToken, setOauth2RefreshToken] = useState('')

  // ── Sidebar state ──
  const [apiCategories, setApiCategories] = useState<ApiCategory[]>([])
  const [endpointGroups, setEndpointGroups] = useState<{ name: string; type: string; endpoints: { method: string; path: string; desc: string }[] }[]>([])
  const [epSearch, setEpSearch] = useState('')
  const [expandedEpCats, setExpandedEpCats] = useState<Set<string>>(new Set())

  // Fetch API docs
  useEffect(() => {
    apiFetch('/api-docs', token)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setApiCategories(d.data.categories)
          const models: typeof endpointGroups = []
          for (const cat of d.data.categories) {
            if (cat.endpoints.length === 0) continue
            // REST sidebar only shows model endpoints
            if (cat.type !== 'model') continue
            models.push({
              name: cat.name,
              type: cat.type,
              endpoints: cat.endpoints.map((ep: any) => ({ method: ep.method, path: ep.path, desc: ep.description })),
            })
          }
          setEndpointGroups(models)
        }
      })
      .catch(() => {})
  }, [token])

  // Fetch GraphQL schema on first tab select
  useEffect(() => {
    if (protocol === 'graphql' && !gqlSchema) {
      fetch('/api/dev/graphql/schema', { headers: { 'Authorization': `Bearer ${authToken}` } })
        .then((r) => r.json())
        .then((d) => {
          if (d.success && d.schema) {
            setGqlSchema(d.schema)
            setGqlSchemaTypes(parseGqlSchema(d.schema))
          }
        })
        .catch(() => {})
    }
  }, [protocol])

  // ── Auth helpers ──
  const getAuthHeaders = (): Record<string, string> => {
    if (authMode === 'bearer' && authToken) return { 'Authorization': `Bearer ${authToken}` }
    return {}
  }

  const copyToken = () => {
    navigator.clipboard.writeText(authToken)
    setCopiedToken(true)
    setTimeout(() => setCopiedToken(false), 1500)
  }

  // ── Helpers ──
  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return 'text-emerald-600'
    if (status >= 300 && status < 400) return 'text-blue-600'
    if (status >= 400 && status < 500) return 'text-orange-600'
    return 'text-red-600'
  }

  const copyResponse = () => {
    const text = typeof response?.body === 'string' ? response.body : JSON.stringify(response?.body, null, 2)
    navigator.clipboard.writeText(text)
    setCopiedRes(true)
    setTimeout(() => setCopiedRes(false), 1500)
  }

  const addToHistory = (proto: string, label: string, status: number, duration: number) => {
    setHistory((prev) => [{ protocol: proto, label, status, duration, ts: Date.now() }, ...prev.slice(0, 19)])
  }

  const executeRequest = async (fetchUrl: string, fetchOpts: RequestInit, label: string, proto: string) => {
    setLoading(true)
    setError(null)
    setResponse(null)
    const startTime = performance.now()
    try {
      const res = await fetch(fetchUrl, fetchOpts)
      const duration = Math.round(performance.now() - startTime)
      const resHeaders: Record<string, string> = {}
      res.headers.forEach((v, k) => { resHeaders[k] = v })
      const text = await res.text()
      let parsed: any
      try { parsed = JSON.parse(text) } catch { parsed = text }
      const size = new Blob([text]).size
      setResponse({ status: res.status, statusText: res.statusText, headers: resHeaders, body: parsed, duration, size })
      setResponseTab('body')
      addToHistory(proto, label, res.status, duration)
    } catch (err: any) {
      setError(err.message || 'Network error')
    }
    setLoading(false)
  }

  // ── REST execute ──
  const executeRest = useCallback(async () => {
    if (!url.trim()) return
    const headerObj: Record<string, string> = { ...getAuthHeaders() }
    headers.forEach((h) => { if (h.key.trim()) headerObj[h.key.trim()] = h.value })
    const fetchOpts: RequestInit = { method, headers: headerObj }
    if (['POST', 'PUT', 'PATCH'].includes(method) && body.trim()) fetchOpts.body = body
    await executeRequest(url, fetchOpts, `${method} ${url}`, 'REST')
  }, [method, url, headers, body, authMode, authToken])

  // ── GraphQL execute ──
  const executeGraphql = useCallback(async () => {
    if (!gqlQuery.trim()) return
    let variables: any = undefined
    if (gqlVars.trim()) {
      try { variables = JSON.parse(gqlVars) } catch { setError('Invalid JSON in variables'); return }
    }
    const payload = JSON.stringify({ query: gqlQuery, variables })
    await executeRequest('/api/dev/graphql', {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: payload,
    }, 'GraphQL query', 'GraphQL')
  }, [gqlQuery, gqlVars, authMode, authToken])

  // ── JSON-RPC execute ──
  const executeJsonRpc = useCallback(async () => {
    if (!rpcMethod.trim()) return
    let params: any = {}
    if (rpcParams.trim()) {
      try { params = JSON.parse(rpcParams) } catch { setError('Invalid JSON in params'); return }
    }
    const payload = JSON.stringify({ jsonrpc: '2.0', method: rpcMethod, params, id: Date.now() })
    await executeRequest('/api/jsonrpc', {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: payload,
    }, `RPC ${rpcMethod}`, 'JSON-RPC')
  }, [rpcMethod, rpcParams, authMode, authToken])

  // ── SOAP execute ──
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

  const executeSoap = useCallback(async () => {
    if (!soapTable.trim() || !soapOperation.trim()) return
    let parsed: any = {}
    if (soapParams.trim()) {
      try { parsed = JSON.parse(soapParams) } catch { setError('Invalid JSON in params'); return }
    }
    // Build a SOAP 1.1 envelope from the JSON params
    const opName = `${soapOperation}${soapTable.charAt(0).toUpperCase() + soapTable.slice(1)}`
    const innerXml = Object.entries(parsed).map(([k, v]) => {
      if (v === null || v === undefined) return ''
      if (typeof v === 'object') {
        const inner = Object.entries(v).map(([kk, vv]) => `      <${kk}>${escapeXml(String(vv))}</${kk}>`).join('\n')
        return `    <${k}>\n${inner}\n    </${k}>`
      }
      return `    <${k}>${escapeXml(String(v))}</${k}>`
    }).filter(Boolean).join('\n')
    const envelope = `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <${opName}>
${innerXml}
    </${opName}>
  </soap:Body>
</soap:Envelope>`
    await executeRequest(`/soap/${soapTable}`, {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'text/xml' },
      body: envelope,
    }, `SOAP ${opName}`, 'SOAP')
  }, [soapTable, soapOperation, soapParams, authMode, authToken])

  // ── gRPC execute (proxied through dev backend since browsers can't speak gRPC directly) ──
  const executeGrpc = useCallback(async () => {
    if (!grpcTable.trim() || !grpcOp.trim()) return
    let parsed: any = {}
    if (grpcPayload.trim()) {
      try { parsed = JSON.parse(grpcPayload) } catch { setError('Invalid JSON in payload'); return }
    }
    await executeRequest('/api/dev/grpc/invoke', {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ table: grpcTable, op: grpcOp, payload: parsed }),
    }, `gRPC ${grpcOp}(${grpcTable})`, 'gRPC')
  }, [grpcTable, grpcOp, grpcPayload, authMode, authToken])

  // ── Webhook test publish ──
  const executeWebhook = useCallback(async () => {
    if (!whEvent.trim()) return
    let parsed: any = {}
    if (whPayload.trim()) {
      try { parsed = JSON.parse(whPayload) } catch { setError('Invalid JSON in payload'); return }
    }
    await executeRequest('/api/dev/webhook/publish', {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: whEvent, data: parsed }),
    }, `Publish ${whEvent}`, 'Webhook')
  }, [whEvent, whPayload, authMode, authToken])

  // ── WebRTC signaling ──
  const rtcConnect = async () => {
    if (rtcRef.current) return
    try {
      const { io } = await import('socket.io-client')
      const socket = io('/webrtc', { auth: { token: authToken }, transports: ['websocket'] })
      rtcRef.current = socket
      setRtcLog((prev) => [...prev, { dir: 'sys', msg: `Connecting to /webrtc as room "${rtcRoom}"...`, ts: Date.now() }])
      socket.on('connect', () => {
        setRtcConnected(true)
        setRtcLog((prev) => [...prev, { dir: 'sys', msg: `Connected (socketId=${socket.id})`, ts: Date.now() }])
        socket.emit('join', { roomId: rtcRoom }, (res: any) => {
          setRtcLog((prev) => [...prev, { dir: 'in', msg: `join ack: ${JSON.stringify(res)}`, ts: Date.now() }])
        })
      })
      socket.on('disconnect', (reason: string) => {
        setRtcConnected(false)
        rtcRef.current = null
        setRtcLog((prev) => [...prev, { dir: 'sys', msg: `Disconnected (${reason})`, ts: Date.now() }])
      })
      socket.on('connect_error', (err: any) => {
        setRtcLog((prev) => [...prev, { dir: 'sys', msg: `Connect error: ${err?.message || err}`, ts: Date.now() }])
      })
      socket.on('peer-joined', (data: any) => {
        setRtcLog((prev) => [...prev, { dir: 'in', msg: `peer-joined: ${JSON.stringify(data)}`, ts: Date.now() }])
      })
      socket.on('peer-left', (data: any) => {
        setRtcLog((prev) => [...prev, { dir: 'in', msg: `peer-left: ${JSON.stringify(data)}`, ts: Date.now() }])
      })
      socket.on('signal', (data: any) => {
        setRtcLog((prev) => [...prev, { dir: 'in', msg: `signal: ${JSON.stringify(data)}`, ts: Date.now() }])
      })
    } catch (err: any) {
      setRtcLog((prev) => [...prev, { dir: 'sys', msg: `Error: ${err.message}`, ts: Date.now() }])
    }
  }

  const rtcDisconnect = () => {
    if (!rtcRef.current) return
    try { rtcRef.current.emit('leave', { roomId: rtcRoom }) } catch {}
    rtcRef.current.disconnect()
    rtcRef.current = null
    setRtcConnected(false)
  }

  const rtcSendOffer = () => {
    if (!rtcRef.current) return
    const payload = { roomId: rtcRoom, to: 'broadcast', kind: 'offer', payload: { sdp: '<demo SDP offer>' } }
    rtcRef.current.emit('signal', payload)
    setRtcLog((prev) => [...prev, { dir: 'out', msg: `signal sent: ${JSON.stringify(payload)}`, ts: Date.now() }])
  }

  useEffect(() => () => {
    if (rtcRef.current) { try { rtcRef.current.disconnect() } catch {} }
  }, [])

  // ── Batch API execute ──
  const executeBatch = useCallback(async () => {
    if (!batchRequests.trim()) return
    let parsed: any
    try { parsed = JSON.parse(batchRequests) } catch { setError('Invalid JSON in batch requests'); return }
    await executeRequest('/api/v1/batch', {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed),
    }, 'Batch request', 'Batch')
  }, [batchRequests, authMode, authToken])

  // ── SSE connect/disconnect ──
  const sseConnect = () => {
    if (sseRef.current) return
    const params = new URLSearchParams({ token: authToken, subscribe: sseModels })
    const es = new EventSource(`/api/v1/events/stream?${params}`)
    sseRef.current = es
    setSseConnected(true)
    setSseLog((prev) => [...prev, { event: 'system', data: `Connecting to SSE (subscribe: ${sseModels})...`, ts: Date.now() }])
    es.onopen = () => {
      setSseLog((prev) => [...prev, { event: 'system', data: 'Connected', ts: Date.now() }])
    }
    es.onmessage = (e) => {
      setSseLog((prev) => [...prev, { event: 'message', data: e.data, ts: Date.now() }])
    }
    es.addEventListener('connected', (e: any) => {
      setSseLog((prev) => [...prev, { event: 'connected', data: e.data, ts: Date.now() }])
    })
    es.addEventListener('record:created', (e: any) => {
      setSseLog((prev) => [...prev, { event: 'record:created', data: e.data, ts: Date.now() }])
    })
    es.addEventListener('record:updated', (e: any) => {
      setSseLog((prev) => [...prev, { event: 'record:updated', data: e.data, ts: Date.now() }])
    })
    es.addEventListener('record:deleted', (e: any) => {
      setSseLog((prev) => [...prev, { event: 'record:deleted', data: e.data, ts: Date.now() }])
    })
    es.addEventListener('heartbeat', (e: any) => {
      setSseLog((prev) => [...prev, { event: 'heartbeat', data: e.data, ts: Date.now() }])
    })
    es.onerror = () => {
      setSseLog((prev) => [...prev, { event: 'error', data: 'Connection error or closed', ts: Date.now() }])
      setSseConnected(false)
      sseRef.current = null
    }
  }

  const sseDisconnect = () => {
    sseRef.current?.close()
    sseRef.current = null
    setSseConnected(false)
    setSseLog((prev) => [...prev, { event: 'system', data: 'Disconnected', ts: Date.now() }])
  }

  // Cleanup SSE on unmount
  useEffect(() => () => { sseRef.current?.close() }, [])

  // ── OAuth2 execute ──
  const executeOAuth2Token = useCallback(async () => {
    if (!oauth2ClientId.trim()) { setError('Client ID is required'); return }
    const bodyParams: Record<string, string> = {
      grant_type: oauth2GrantType,
      client_id: oauth2ClientId,
      scope: oauth2Scope,
    }
    if (oauth2ClientSecret) bodyParams.client_secret = oauth2ClientSecret
    if (oauth2GrantType === 'refresh_token') {
      if (!oauth2RefreshToken.trim()) { setError('Refresh token is required'); return }
      bodyParams.refresh_token = oauth2RefreshToken
    }
    await executeRequest('/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(bodyParams).toString(),
    }, `OAuth2 ${oauth2GrantType}`, 'OAuth2')
  }, [oauth2ClientId, oauth2ClientSecret, oauth2GrantType, oauth2Scope, oauth2RefreshToken])

  const oauth2Introspect = async () => {
    const token = (response?.body as any)?.access_token || authToken
    await executeRequest(`/api/oauth2/tokeninfo?access_token=${encodeURIComponent(token)}`, {
      method: 'GET',
    }, 'OAuth2 introspect', 'OAuth2')
  }

  const oauth2Revoke = async () => {
    const token = (response?.body as any)?.access_token || authToken
    if (!oauth2ClientId.trim()) { setError('Client ID is required'); return }
    const bodyParams: Record<string, string> = {
      token,
      client_id: oauth2ClientId,
    }
    if (oauth2ClientSecret) bodyParams.client_secret = oauth2ClientSecret
    await executeRequest('/api/oauth2/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(bodyParams).toString(),
    }, 'OAuth2 revoke', 'OAuth2')
  }

  // ── Auth actions ──
  const authLogin = async () => {
    if (!authUsername.trim() || !authPassword.trim()) return
    await executeRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: authUsername, password: authPassword }),
    }, 'Login', 'Auth')
  }

  // Auto-extract token after auth login
  useEffect(() => {
    if (protocol === 'auth' && response?.status === 200 && response.body?.data?.token) {
      setAuthToken(response.body.data.token)
    }
  }, [response])

  const authRefresh = async () => {
    await executeRequest('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: authToken }),
    }, 'Refresh Token', 'Auth')
  }

  const authVerify = async () => {
    await executeRequest('/api/auth/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: authToken }),
    }, 'Verify Token', 'Auth')
  }

  const authProfile = async () => {
    await executeRequest('/api/auth/profile', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${authToken}` },
    }, 'Get Profile', 'Auth')
  }

  const authLogout = async () => {
    await executeRequest('/api/auth/logout', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${authToken}` },
    }, 'Logout', 'Auth')
  }

  // ── WebSocket ──
  const wsConnect = () => {
    if (wsRef.current) return
    try {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws
      setWsLog((prev) => [...prev, { dir: 'sys', msg: `Connecting to ${wsUrl}...`, ts: Date.now() }])
      ws.onopen = () => {
        setWsConnected(true)
        setWsLog((prev) => [...prev, { dir: 'sys', msg: 'Connected', ts: Date.now() }])
      }
      ws.onmessage = (e) => {
        setWsLog((prev) => [...prev, { dir: 'in', msg: typeof e.data === 'string' ? e.data : '[binary]', ts: Date.now() }])
      }
      ws.onclose = (e) => {
        setWsConnected(false)
        wsRef.current = null
        setWsLog((prev) => [...prev, { dir: 'sys', msg: `Disconnected (${e.code})`, ts: Date.now() }])
      }
      ws.onerror = () => {
        setWsLog((prev) => [...prev, { dir: 'sys', msg: 'Connection error', ts: Date.now() }])
      }
    } catch (err: any) {
      setWsLog((prev) => [...prev, { dir: 'sys', msg: `Error: ${err.message}`, ts: Date.now() }])
    }
  }

  const wsDisconnect = () => {
    wsRef.current?.close()
    wsRef.current = null
    setWsConnected(false)
  }

  const wsSend = () => {
    if (!wsRef.current || !wsMessage.trim()) return
    wsRef.current.send(wsMessage)
    setWsLog((prev) => [...prev, { dir: 'out', msg: wsMessage, ts: Date.now() }])
    setWsMessage('')
  }

  // Cleanup WS on unmount
  useEffect(() => () => { wsRef.current?.close() }, [])

  // ── Header helpers ──
  const addHeader = () => setHeaders((prev) => [...prev, { id: String(Date.now()), key: '', value: '' }])
  const removeHeader = (id: string) => setHeaders((prev) => prev.filter((h) => h.id !== id))
  const updateHeader = (id: string, field: 'key' | 'value', val: string) => setHeaders((prev) => prev.map((h) => h.id === id ? { ...h, [field]: val } : h))

  const selectEndpoint = (val: string) => {
    const [m, ...rest] = val.split(' ')
    setMethod(m || 'GET')
    setUrl(rest.join(' '))
    setProtocol('rest')
  }

  const toggleEpCat = (name: string) => {
    setExpandedEpCats((prev) => { const next = new Set(prev); if (next.has(name)) next.delete(name); else next.add(name); return next })
  }

  const filteredEpGroups = epSearch
    ? endpointGroups.map((g) => {
        const lower = epSearch.toLowerCase()
        if (g.name.toLowerCase().includes(lower)) return g
        const filtered = g.endpoints.filter((ep) => ep.path.toLowerCase().includes(lower) || ep.method.toLowerCase().includes(lower))
        return filtered.length > 0 ? { ...g, endpoints: filtered } : null
      }).filter(Boolean) as typeof endpointGroups
    : endpointGroups

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      if (protocol === 'rest') executeRest()
      else if (protocol === 'graphql') executeGraphql()
      else if (protocol === 'jsonrpc') executeJsonRpc()
      else if (protocol === 'batch') executeBatch()
      else if (protocol === 'oauth2') executeOAuth2Token()
      else if (protocol === 'websocket') wsSend()
      else if (protocol === 'auth') authLogin()
      else if (protocol === 'soap') executeSoap()
      else if (protocol === 'grpc') executeGrpc()
      else if (protocol === 'webhook') executeWebhook()
    }
  }

  const formatBody = () => { try { setBody(JSON.stringify(JSON.parse(body), null, 2)) } catch {} }
  const showBody = ['POST', 'PUT', 'PATCH'].includes(method)

  // ── Derived data ──
  const wsCategory = apiCategories.find((c) => c.type === 'websocket')
  const authCategory = apiCategories.find((c) => c.type === 'auth')

  const refreshGqlSchema = () => {
    fetch('/api/dev/graphql/schema', { headers: { 'Authorization': `Bearer ${authToken}` } })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.schema) {
          setGqlSchema(d.schema)
          setGqlSchemaTypes(parseGqlSchema(d.schema))
        }
      })
      .catch(() => {})
  }

  const PROTOCOL_TABS = [
    { key: 'rest' as const, label: 'REST', icon: <Globe className="h-3.5 w-3.5" /> },
    { key: 'graphql' as const, label: 'GraphQL', icon: <Code className="h-3.5 w-3.5" /> },
    { key: 'soap' as const, label: 'SOAP', icon: <FileCode2 className="h-3.5 w-3.5" /> },
    { key: 'grpc' as const, label: 'gRPC', icon: <Cable className="h-3.5 w-3.5" /> },
    { key: 'websocket' as const, label: 'WebSocket', icon: <Radio className="h-3.5 w-3.5" /> },
    { key: 'webrtc' as const, label: 'WebRTC', icon: <Video className="h-3.5 w-3.5" /> },
    { key: 'webhook' as const, label: 'Webhook', icon: <WebhookIcon className="h-3.5 w-3.5" /> },
    { key: 'jsonrpc' as const, label: 'JSON-RPC', icon: <Braces className="h-3.5 w-3.5" /> },
    { key: 'batch' as const, label: 'Batch', icon: <Layers className="h-3.5 w-3.5" /> },
    { key: 'sse' as const, label: 'SSE', icon: <Podcast className="h-3.5 w-3.5" /> },
    { key: 'oauth2' as const, label: 'OAuth2', icon: <KeyRound className="h-3.5 w-3.5" /> },
    { key: 'auth' as const, label: 'Auth', icon: <Shield className="h-3.5 w-3.5" /> },
  ]

  // ── Auth Config Bar (shared across REST/GraphQL/JSON-RPC) ──
  const AuthConfigBar = () => (
    <div className="flex items-center gap-2 p-2 bg-muted/30 border rounded-lg text-xs">
      <Shield className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      <Select value={authMode} onValueChange={(v: 'bearer' | 'none') => setAuthMode(v)}>
        <SelectTrigger className="h-7 w-[130px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="bearer" className="text-xs">Bearer Token</SelectItem>
          <SelectItem value="none" className="text-xs">No Auth</SelectItem>
        </SelectContent>
      </Select>
      {authMode === 'bearer' && (
        <Input value={authToken} onChange={(e) => setAuthToken(e.target.value)} className="flex-1 h-7 text-xs font-mono" placeholder="Token..." />
      )}
    </div>
  )

  return (
    <div className="flex gap-4 flex-col lg:flex-row lg:h-[calc(100vh-14rem)]" onKeyDown={handleKeyDown}>
      {/* Left: Protocol-aware sidebar */}
      <div className="lg:w-[260px] shrink-0 flex flex-col gap-2 lg:overflow-hidden">

        {/* REST sidebar: Endpoint explorer */}
        {protocol === 'rest' && (
          <>
            <div className="relative">
              <Search className="absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Search endpoints..." value={epSearch} onChange={(e) => setEpSearch(e.target.value)} className="ps-8 h-8 text-xs" />
            </div>
            <div className="flex-1 lg:overflow-y-auto space-y-0.5 pe-0.5">
              {filteredEpGroups.map((group) => {
                const isOpen = expandedEpCats.has(group.name) || !!epSearch
                return (
                  <div key={group.name} className="border rounded-md overflow-hidden">
                    <button onClick={() => toggleEpCat(group.name)} className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50 transition-colors">
                      {isOpen ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
                      <span className="text-muted-foreground">{CATEGORY_ICONS[group.type]}</span>
                      <span className="truncate">{group.name}</span>
                      <Badge variant="secondary" className="text-[9px] ms-auto shrink-0 px-1 py-0">{group.endpoints.length}</Badge>
                    </button>
                    {isOpen && (
                      <div className="border-t bg-muted/20">
                        {group.endpoints.map((ep, i) => (
                          <button
                            key={i}
                            onClick={() => selectEndpoint(`${ep.method} ${ep.path}`)}
                            className={cn('w-full flex items-center gap-1.5 px-2.5 py-1 text-[11px] hover:bg-muted/40 transition-colors text-start', url === ep.path && method === ep.method && 'bg-primary/5 border-s-2 border-s-primary')}
                          >
                            <MethodBadge method={ep.method} />
                            <span className="font-mono truncate text-muted-foreground">{ep.path}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
              {filteredEpGroups.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No endpoints found</p>}
            </div>
          </>
        )}

        {/* GraphQL sidebar: Schema explorer grouped by Query/Mutation/Subscription */}
        {protocol === 'graphql' && (
          <>
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Schema</h4>
              <Button variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={refreshGqlSchema}>
                <RefreshCw className="h-3 w-3" /> Refresh
              </Button>
            </div>
            <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
              {gqlSchemaTypes.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Loading schema...</p>
              ) : (
                (() => {
                  const queryType = gqlSchemaTypes.find((t) => t.name === 'Query')
                  const mutationType = gqlSchemaTypes.find((t) => t.name === 'Mutation')
                  const subscriptionType = gqlSchemaTypes.find((t) => t.name === 'Subscription')
                  const otherTypes = gqlSchemaTypes.filter((t) => !['Query', 'Mutation', 'Subscription'].includes(t.name))

                  const renderFieldClick = (field: string, op: 'query' | 'mutation' | 'subscription') => {
                    const fieldName = (field.split('(')[0] || '').split(':')[0]?.trim() || ''
                    if (!fieldName) return
                    const hasArgs = field.includes('(')
                    const argsPart = hasArgs ? (field.match(/\(([^)]*)\)/)?.[1] ?? '') : ''
                    const argsStr = hasArgs ? `(${argsPart})` : ''
                    setGqlOperation(op)
                    setGqlQuery(`${op} {\n  ${fieldName}${argsStr} {\n    id\n  }\n}`)
                  }

                  const renderSection = (label: string, type: { name: string; fields: string[] } | undefined, op: 'query' | 'mutation' | 'subscription', color: string) => {
                    if (!type || type.fields.length === 0) return null
                    const isOpen = expandedGqlTypes.has(type.name)
                    return (
                      <div className="border rounded-md overflow-hidden">
                        <button
                          onClick={() => setExpandedGqlTypes((prev) => { const next = new Set(prev); if (next.has(type.name)) next.delete(type.name); else next.add(type.name); return next })}
                          className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50 transition-colors"
                        >
                          {isOpen ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
                          <span className={cn('h-2 w-2 rounded-full shrink-0', color)} />
                          <span className="font-semibold">{label}</span>
                          <Badge variant="secondary" className="text-[9px] ms-auto shrink-0 px-1 py-0">{type.fields.length}</Badge>
                        </button>
                        {isOpen && (
                          <div className="border-t bg-muted/20">
                            {type.fields.map((f, i) => (
                              <button
                                key={i}
                                onClick={() => renderFieldClick(f, op)}
                                className="w-full text-start px-2.5 py-1 text-[11px] font-mono text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors truncate"
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  }

                  return (
                    <>
                      {renderSection('Query', queryType, 'query', 'bg-emerald-500')}
                      {renderSection('Mutation', mutationType, 'mutation', 'bg-blue-500')}
                      {renderSection('Subscription', subscriptionType, 'subscription', 'bg-purple-500')}
                      {otherTypes.length > 0 && (
                        <>
                          <h5 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mt-2">Types</h5>
                          {otherTypes.map((type) => {
                            const isOpen = expandedGqlTypes.has(type.name)
                            const insertTypeQuery = (e: React.MouseEvent) => {
                              e.stopPropagation()
                              const fieldNames = type.fields.map((f) => (f.split('(')[0] || '').split(':')[0]?.trim() || '').filter(Boolean)
                              const fields = fieldNames.map((f) => `    ${f}`).join('\n')
                              const tableName = type.name.charAt(0).toLowerCase() + type.name.slice(1)
                              setGqlOperation('query')
                              setGqlQuery(`${gqlOperation} {\n  all_${tableName}(limit: 10) {\n${fields}\n  }\n}`)
                            }
                            return (
                              <div key={type.name} className="border rounded-md overflow-hidden">
                                <button
                                  onClick={() => setExpandedGqlTypes((prev) => { const next = new Set(prev); if (next.has(type.name)) next.delete(type.name); else next.add(type.name); return next })}
                                  className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50 transition-colors"
                                >
                                  {isOpen ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
                                  <Code className="h-3 w-3 text-pink-500 shrink-0" />
                                  <span className="font-mono truncate">{type.name}</span>
                                  <button onClick={insertTypeQuery} className="ms-auto shrink-0 text-[9px] text-primary hover:underline px-1" title="Insert into query">+ query</button>
                                  <Badge variant="secondary" className="text-[9px] shrink-0 px-1 py-0">{type.fields.length}</Badge>
                                </button>
                                {isOpen && (
                                  <div className="border-t bg-muted/20">
                                    {type.fields.map((f, i) => {
                                      const fieldName = (f.split('(')[0] || '').split(':')[0]?.trim() || ''
                                      return (
                                        <button
                                          key={i}
                                          onClick={() => {
                                            // Append field into current query before the last closing brace
                                            setGqlQuery((prev) => {
                                              const lastBrace = prev.lastIndexOf('}')
                                              if (lastBrace === -1) return prev
                                              const secondLastBrace = prev.lastIndexOf('}', lastBrace - 1)
                                              if (secondLastBrace === -1) return prev
                                              return prev.slice(0, secondLastBrace) + `  ${fieldName}\n  ` + prev.slice(secondLastBrace)
                                            })
                                          }}
                                          className="w-full text-start px-2.5 py-1 text-[11px] font-mono text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors truncate"
                                          title={`Add "${fieldName}" to query`}
                                        >
                                          {f}
                                        </button>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </>
                      )}
                    </>
                  )
                })()
              )}
            </div>
          </>
        )}

        {/* WebSocket sidebar: Events & reference */}
        {protocol === 'websocket' && (
          <div className="flex-1 lg:overflow-y-auto space-y-3 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Events Reference</h4>
            {wsCategory?.info ? (
              <>
                {wsCategory.info.events && (
                  <div className="space-y-1">
                    <h5 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Events</h5>
                    {wsCategory.info.events.map((ev: any, i: number) => (
                      <div key={i} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                        <span className="font-mono font-medium text-emerald-600 truncate">{ev.name}</span>
                        <span className="text-muted-foreground shrink-0 text-[10px]">{ev.direction}</span>
                      </div>
                    ))}
                  </div>
                )}
                {wsCategory.info.rooms && (
                  <div className="space-y-1">
                    <h5 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Rooms</h5>
                    {wsCategory.info.rooms.map((room: any, i: number) => (
                      <div key={i} className="px-2 py-1 text-[11px] border rounded bg-muted/20">
                        <span className="font-mono font-medium">{room.pattern}</span>
                        <p className="text-muted-foreground text-[10px]">{room.description}</p>
                      </div>
                    ))}
                  </div>
                )}
                {wsCategory.info.connectionExample && (
                  <div className="space-y-1">
                    <h5 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Example</h5>
                    <pre className="text-[10px] font-mono bg-muted/30 border rounded p-2 whitespace-pre-wrap break-all">{wsCategory.info.connectionExample}</pre>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">No WebSocket info available</p>
            )}
          </div>
        )}

        {/* JSON-RPC sidebar: Method list */}
        {protocol === 'jsonrpc' && (
          <div className="flex-1 lg:overflow-y-auto space-y-0.5 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">RPC Methods</h4>
            {RPC_METHODS.map((m) => (
              <button
                key={m.method}
                onClick={() => { setRpcMethod(m.method); setRpcParams(m.template) }}
                className={cn('w-full text-start px-2.5 py-1.5 text-xs border rounded-md hover:bg-muted/50 transition-colors', rpcMethod === m.method && 'bg-primary/5 border-primary/30')}
              >
                <span className="font-mono font-medium">{m.method}</span>
                <p className="text-[10px] text-muted-foreground">{m.desc}</p>
              </button>
            ))}
          </div>
        )}

        {/* Auth sidebar: Auth endpoints */}
        {protocol === 'auth' && (
          <div className="flex-1 lg:overflow-y-auto space-y-0.5 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Auth Endpoints</h4>
            {authCategory?.endpoints?.map((ep, i) => (
              <button
                key={i}
                onClick={() => {
                  const hdrs: Record<string, string> = { 'Content-Type': 'application/json' }
                  if (ep.auth) hdrs['Authorization'] = `Bearer ${authToken}`
                  executeRequest(ep.path, { method: ep.method, headers: hdrs }, `${ep.method} ${ep.path}`, 'Auth')
                }}
                className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] border rounded-md hover:bg-muted/50 transition-colors text-start"
              >
                <MethodBadge method={ep.method} />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{ep.path}</span>
                  <span className="text-[10px] text-muted-foreground truncate block">{ep.description}</span>
                </div>
              </button>
            )) || <p className="text-xs text-muted-foreground text-center py-4">Loading...</p>}
          </div>
        )}

        {/* Batch sidebar: Quick templates */}
        {protocol === 'batch' && (
          <div className="flex-1 lg:overflow-y-auto space-y-0.5 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Templates</h4>
            {[
              { label: 'Parallel GETs', desc: 'Fetch multiple resources at once', template: '{\n  "requests": [\n    { "id": "1", "method": "GET", "path": "/api/v1/companies" },\n    { "id": "2", "method": "GET", "path": "/api/v1/users" }\n  ]\n}' },
              { label: 'Chained Create', desc: 'Create parent then child with $ref', template: '{\n  "requests": [\n    { "id": "1", "method": "POST", "path": "/api/v1/companies", "body": { "name": "New Corp" } },\n    { "id": "2", "method": "POST", "path": "/api/v1/users", "body": { "name": "Admin", "companyId": "$ref:1.data.id" }, "dependsOn": ["1"] }\n  ]\n}' },
              { label: 'Mixed Operations', desc: 'GET + POST + DELETE in one call', template: '{\n  "requests": [\n    { "id": "1", "method": "GET", "path": "/api/v1/companies?limit=5" },\n    { "id": "2", "method": "POST", "path": "/api/v1/companies", "body": { "name": "Test" } },\n    { "id": "3", "method": "DELETE", "path": "/api/v1/companies/UUID" }\n  ]\n}' },
            ].map((tpl) => (
              <button
                key={tpl.label}
                onClick={() => setBatchRequests(tpl.template)}
                className="w-full text-start px-2.5 py-1.5 text-xs border rounded-md hover:bg-muted/50 transition-colors"
              >
                <span className="font-medium">{tpl.label}</span>
                <p className="text-[10px] text-muted-foreground">{tpl.desc}</p>
              </button>
            ))}
            <div className="mt-3 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Info</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p>Max 50 sub-requests per batch</p>
                <p><code className="bg-muted px-1 rounded">$ref:id.path</code> — reference earlier results</p>
                <p><code className="bg-muted px-1 rounded">dependsOn</code> — control execution order</p>
              </div>
            </div>
          </div>
        )}

        {/* SSE sidebar: Event types reference */}
        {protocol === 'sse' && (
          <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Event Types</h4>
            {[
              { event: 'connected', desc: 'Initial connection confirmation', color: 'text-blue-500' },
              { event: 'record:created', desc: 'New record was created', color: 'text-emerald-500' },
              { event: 'record:updated', desc: 'Record was updated', color: 'text-amber-500' },
              { event: 'record:deleted', desc: 'Record was deleted', color: 'text-red-500' },
              { event: 'heartbeat', desc: 'Keepalive every 30s', color: 'text-muted-foreground' },
            ].map((ev) => (
              <div key={ev.event} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <span className={cn('font-mono font-medium', ev.color)}>{ev.event}</span>
                <span className="text-muted-foreground text-[10px] ms-auto">{ev.desc}</span>
              </div>
            ))}
            <div className="mt-2 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Subscribe</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p><code className="bg-muted px-1 rounded">*</code> — all models</p>
                <p><code className="bg-muted px-1 rounded">orders,users</code> — specific models</p>
                <p>Auth via <code className="bg-muted px-1 rounded">?token=JWT</code></p>
                <p>Supports <code className="bg-muted px-1 rounded">Last-Event-ID</code> reconnection</p>
              </div>
            </div>
          </div>
        )}

        {/* OAuth2 sidebar: Grant types & endpoints */}
        {protocol === 'oauth2' && (
          <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Endpoints</h4>
            {[
              { method: 'POST', path: '/api/oauth2/token', desc: 'Get access token' },
              { method: 'GET', path: '/api/oauth2/authorize', desc: 'Start auth code flow' },
              { method: 'POST', path: '/api/oauth2/authorize/confirm', desc: 'Approve authorization' },
              { method: 'POST', path: '/api/oauth2/revoke', desc: 'Revoke token' },
              { method: 'GET', path: '/api/oauth2/tokeninfo', desc: 'Introspect token' },
            ].map((ep) => (
              <div key={ep.path} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <MethodBadge method={ep.method} />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{ep.path}</span>
                  <span className="text-[10px] text-muted-foreground">{ep.desc}</span>
                </div>
              </div>
            ))}
            <div className="mt-2 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Info</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p>Access token: 1 hour</p>
                <p>Refresh token: 30 days</p>
                <p>Auth code: 10 minutes</p>
                <p>PKCE: S256 + plain supported</p>
                <p>Scopes: read, write, admin, read:model</p>
              </div>
            </div>
          </div>
        )}

        {/* SOAP sidebar */}
        {protocol === 'soap' && (
          <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Operations</h4>
            {['List', 'Get', 'Create', 'Update', 'Delete', 'Count'].map((op) => (
              <div key={op} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <MethodBadge method="POST" />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{op}{soapTable.charAt(0).toUpperCase() + soapTable.slice(1)}</span>
                  <span className="text-[10px] text-muted-foreground">/soap/{soapTable}</span>
                </div>
              </div>
            ))}
            <div className="mt-2 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Info</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p>SOAP 1.1, text/xml</p>
                <p>Auto-generated WSDL per model</p>
                <p>Auth: same Bearer token as REST</p>
                <a href={`/soap/${soapTable}?wsdl`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">View WSDL <ExternalLink className="h-3 w-3" /></a>
              </div>
            </div>
          </div>
        )}

        {/* gRPC sidebar */}
        {protocol === 'grpc' && (
          <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Invoke ops</h4>
            {['findById', 'findAll', 'create', 'update', 'delete', 'count', 'action'].map((op) => (
              <div key={op} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <span className="font-mono w-2 h-2 rounded-full bg-amber-500/60 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{op}</span>
                  <span className="text-[10px] text-muted-foreground">buildlish.Gateway/Invoke</span>
                </div>
              </div>
            ))}
            <div className="mt-2 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Info</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p>HTTP/2, protobuf framing</p>
                <p>Generic Invoke RPC with JSON payload</p>
                <p>Default port: 50051 (env <span className="font-mono">GRPC_PORT</span>)</p>
                <p>Used internally for cross-service federation</p>
              </div>
            </div>
          </div>
        )}

        {/* WebRTC sidebar */}
        {protocol === 'webrtc' && (
          <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Client → Server</h4>
            {[
              { name: 'join', payload: '{ roomId, displayName? }' },
              { name: 'leave', payload: '{ roomId }' },
              { name: 'signal', payload: '{ roomId, to, kind, payload }' },
            ].map((ev) => (
              <div key={ev.name} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <span className="font-mono w-2 h-2 rounded-full bg-blue-500/60 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{ev.name}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{ev.payload}</span>
                </div>
              </div>
            ))}
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-2">Server → Client</h4>
            {[
              { name: 'peer-joined', payload: '{ roomId, peer }' },
              { name: 'peer-left', payload: '{ roomId, peerId }' },
              { name: 'signal', payload: '{ roomId, from, kind, payload }' },
            ].map((ev) => (
              <div key={ev.name} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <span className="font-mono w-2 h-2 rounded-full bg-emerald-500/60 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{ev.name}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{ev.payload}</span>
                </div>
              </div>
            ))}
            <div className="mt-2 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Info</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p>Namespace: /webrtc (Socket.IO)</p>
                <p>ICE servers via <span className="font-mono">WEBRTC_ICE_SERVERS</span></p>
                <p>Server only relays SDP + ICE — media is P2P</p>
              </div>
            </div>
          </div>
        )}

        {/* Webhook sidebar */}
        {protocol === 'webhook' && (
          <div className="flex-1 lg:overflow-y-auto space-y-2 pe-0.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Endpoints</h4>
            {[
              { method: 'GET', path: '/api/v1/webhook_subscriptions', desc: 'List subscriptions' },
              { method: 'POST', path: '/api/v1/webhook_subscriptions', desc: 'Create subscription' },
              { method: 'GET', path: '/api/v1/webhook_deliveries', desc: 'Delivery audit log' },
              { method: 'POST', path: '/api/dev/webhook/publish', desc: 'Test publish (this panel)' },
            ].map((ep) => (
              <div key={ep.path} className="flex items-center gap-1.5 px-2 py-1 text-[11px] border rounded bg-muted/20">
                <MethodBadge method={ep.method} />
                <div className="min-w-0 flex-1">
                  <span className="font-mono truncate block">{ep.path}</span>
                  <span className="text-[10px] text-muted-foreground">{ep.desc}</span>
                </div>
              </div>
            ))}
            <div className="mt-2 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Signature</h4>
              <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground border rounded bg-muted/20 space-y-1">
                <p>Header: <span className="font-mono">X-Webhook-Signature</span></p>
                <p className="font-mono break-all">t=&lt;ts&gt;,v1=&lt;hex hmac-sha256&gt;</p>
                <p>Payload signed: <span className="font-mono">{'`${t}.${body}`'}</span></p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Protocol tabs + builder + response */}
      <div className="flex-1 min-w-0 space-y-3 lg:overflow-y-auto lg:pe-1">
        {/* Protocol tabs */}
        <div className="flex flex-wrap gap-1 border-b pb-2">
          {PROTOCOL_TABS.map((tab) => (
            <Button
              key={tab.key}
              variant={protocol === tab.key ? 'secondary' : 'ghost'}
              size="sm"
              className="h-7 text-xs gap-1.5"
              onClick={() => { setProtocol(tab.key); setResponse(null); setError(null) }}
            >
              {tab.icon} {tab.label}
            </Button>
          ))}
        </div>

        {/* ── REST Builder ── */}
        {protocol === 'rest' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex gap-2">
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger className="w-[100px] h-9 font-mono font-bold text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                      <SelectItem key={m} value={m} className="font-mono text-xs font-bold"><span className={METHOD_COLORS[m]?.split(' ')[1]}>{m}</span></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/api/v1/..." className="flex-1 h-9 font-mono text-sm" />
                <Button onClick={executeRest} disabled={loading || !url.trim()} size="sm" className="h-9 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {t('base.admin.send')}
                </Button>
              </div>
              {/* Headers */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('base.admin.headers')}</h4>
                  <Button variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={addHeader}><Plus className="h-3 w-3" /> {t('base.admin.add')}</Button>
                </div>
                <div className="space-y-1">
                  {headers.map((h) => (
                    <div key={h.id} className="flex gap-1.5 items-center">
                      <Input value={h.key} onChange={(e) => updateHeader(h.id, 'key', e.target.value)} placeholder={t('base.admin.header_name')} className="h-7 text-xs font-mono flex-1" />
                      <Input value={h.value} onChange={(e) => updateHeader(h.id, 'value', e.target.value)} placeholder={t('base.admin.value')} className="h-7 text-xs font-mono flex-[2]" />
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => removeHeader(h.id)}><Trash2 className="h-3 w-3 text-muted-foreground" /></Button>
                    </div>
                  ))}
                </div>
              </div>
              {/* Body */}
              {showBody && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('base.admin.body_json')}</h4>
                    <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={formatBody}>{t('base.admin.format')}</Button>
                  </div>
                  <textarea value={body} onChange={(e) => setBody(e.target.value)} className="w-full h-28 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "key": "value" }' spellCheck={false} />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── GraphQL Builder ── */}
        {protocol === 'graphql' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Code className="h-4 w-4 text-pink-500" />
                  <span className="text-sm font-medium">GraphQL</span>
                  <span className="text-xs text-muted-foreground font-mono">POST /api/dev/graphql</span>
                </div>
                <Button onClick={executeGraphql} disabled={loading || !gqlQuery.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Execute
                </Button>
              </div>
              {/* Operation type selector */}
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Operation</h4>
                <div className="flex gap-1">
                  {(['query', 'mutation', 'subscription'] as const).map((op) => (
                    <Button
                      key={op}
                      variant={gqlOperation === op ? 'secondary' : 'ghost'}
                      size="sm"
                      className="h-6 text-xs capitalize"
                      onClick={() => { setGqlOperation(op); setGqlQuery(GQL_TEMPLATES[op] || '') }}
                    >
                      {op}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  {gqlOperation === 'query' ? 'Query' : gqlOperation === 'mutation' ? 'Mutation' : 'Subscription'}
                </h4>
                <textarea value={gqlQuery} onChange={(e) => setGqlQuery(e.target.value)} className="w-full h-40 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder={`${gqlOperation} { ... }`} spellCheck={false} />
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Variables (JSON)</h4>
                <textarea value={gqlVars} onChange={(e) => setGqlVars(e.target.value)} className="w-full h-16 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "id": "..." }' spellCheck={false} />
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── WebSocket Builder ── */}
        {protocol === 'websocket' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex gap-2">
                <Input value={wsUrl} onChange={(e) => setWsUrl(e.target.value)} placeholder="ws://localhost:5174/socket.io/..." className="flex-1 h-9 font-mono text-xs" />
                {wsConnected ? (
                  <Button onClick={wsDisconnect} variant="destructive" size="sm" className="h-9 gap-1.5 px-4">
                    <XCircle className="h-3.5 w-3.5" /> Disconnect
                  </Button>
                ) : (
                  <Button onClick={wsConnect} size="sm" className="h-9 gap-1.5 px-4">
                    <Radio className="h-3.5 w-3.5" /> Connect
                  </Button>
                )}
              </div>
              {wsConnected && (
                <div className="flex gap-2">
                  <Input value={wsMessage} onChange={(e) => setWsMessage(e.target.value)} placeholder="Message to send..." className="flex-1 h-8 font-mono text-xs" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); wsSend() } }} />
                  <Button onClick={wsSend} disabled={!wsMessage.trim()} size="sm" className="h-8 gap-1 px-3 text-xs">
                    <Send className="h-3 w-3" /> Send
                  </Button>
                </div>
              )}
              {/* Connection status */}
              <div className="flex items-center gap-2 text-xs">
                <span className={cn('h-2 w-2 rounded-full', wsConnected ? 'bg-emerald-500' : 'bg-muted-foreground/30')} />
                <span className="text-muted-foreground">{wsConnected ? 'Connected' : 'Disconnected'}</span>
              </div>
              {/* Event log */}
              <div className="bg-muted/30 border rounded-lg max-h-[300px] overflow-auto">
                {wsLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">No messages yet. Connect and start sending.</p>
                ) : (
                  <div className="divide-y">
                    {wsLog.map((entry, i) => (
                      <div key={i} className="flex items-start gap-2 px-3 py-1.5 text-xs">
                        <span className={cn('shrink-0 font-mono font-bold', entry.dir === 'in' ? 'text-emerald-500' : entry.dir === 'out' ? 'text-blue-500' : 'text-muted-foreground')}>
                          {entry.dir === 'in' ? '<<<' : entry.dir === 'out' ? '>>>' : '---'}
                        </span>
                        <span className="font-mono break-all flex-1">{entry.msg}</span>
                        <span className="text-muted-foreground shrink-0 text-[10px]">{new Date(entry.ts).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {wsLog.length > 0 && (
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setWsLog([])}>Clear log</Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── SOAP Builder ── */}
        {protocol === 'soap' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-indigo-500" />
                  <span className="text-sm font-medium">SOAP 1.1</span>
                  <span className="text-xs text-muted-foreground font-mono">POST /soap/{soapTable}</span>
                </div>
                <Button onClick={executeSoap} disabled={loading || !soapTable.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Execute
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Model (table)</h4>
                  <Input value={soapTable} onChange={(e) => setSoapTable(e.target.value)} placeholder="companies" className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Operation</h4>
                  <Select value={soapOperation} onValueChange={setSoapOperation}>
                    <SelectTrigger className="h-8 text-xs font-mono"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['List', 'Get', 'Create', 'Update', 'Delete', 'Count'].map((op) => (
                        <SelectItem key={op} value={op} className="text-xs font-mono">{op}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Params (JSON → XML)</h4>
                  <a href={`/soap/${soapTable}?wsdl`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline">
                    View WSDL <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <textarea value={soapParams} onChange={(e) => setSoapParams(e.target.value)} className="w-full h-28 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "id": "...", "record": {...} }' spellCheck={false} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                JSON fields are wrapped into the operation envelope. For nested types (e.g. <span className="font-mono">record</span>), use a JSON object.
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── gRPC Builder ── */}
        {protocol === 'grpc' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cable className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-medium">gRPC (buildlish.Gateway/Invoke)</span>
                  <span className="text-xs text-muted-foreground font-mono">POST /api/dev/grpc/invoke</span>
                </div>
                <Button onClick={executeGrpc} disabled={loading || !grpcTable.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Execute
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Table</h4>
                  <Input value={grpcTable} onChange={(e) => setGrpcTable(e.target.value)} placeholder="companies" className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Op</h4>
                  <Select value={grpcOp} onValueChange={setGrpcOp}>
                    <SelectTrigger className="h-8 text-xs font-mono"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['findById', 'findAll', 'create', 'update', 'delete', 'count', 'action'].map((op) => (
                        <SelectItem key={op} value={op} className="text-xs font-mono">{op}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Payload (JSON)</h4>
                <textarea value={grpcPayload} onChange={(e) => setGrpcPayload(e.target.value)} className="w-full h-28 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "options": { "limit": 5 } }' spellCheck={false} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Browsers can't speak gRPC directly. Requests go via a dev proxy that forwards over <span className="font-mono">@grpc/grpc-js</span> to the local gRPC server.
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── WebRTC Signaling Builder ── */}
        {protocol === 'webrtc' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex gap-2">
                <Input value={rtcRoom} onChange={(e) => setRtcRoom(e.target.value)} placeholder="room-id" className="flex-1 h-9 font-mono text-xs" disabled={rtcConnected} />
                {rtcConnected ? (
                  <Button onClick={rtcDisconnect} variant="destructive" size="sm" className="h-9 gap-1.5 px-4">
                    <XCircle className="h-3.5 w-3.5" /> Leave
                  </Button>
                ) : (
                  <Button onClick={rtcConnect} size="sm" className="h-9 gap-1.5 px-4">
                    <Video className="h-3.5 w-3.5" /> Join
                  </Button>
                )}
              </div>
              {rtcConnected && (
                <div className="flex gap-2">
                  <Button onClick={rtcSendOffer} size="sm" variant="outline" className="h-8 gap-1 px-3 text-xs">
                    <Send className="h-3 w-3" /> Send test signal
                  </Button>
                </div>
              )}
              <div className="flex items-center gap-2 text-xs">
                <span className={cn('h-2 w-2 rounded-full', rtcConnected ? 'bg-emerald-500' : 'bg-muted-foreground/30')} />
                <span className="text-muted-foreground">{rtcConnected ? `In room "${rtcRoom}"` : 'Not connected'}</span>
                <span className="text-muted-foreground ms-auto font-mono">/webrtc namespace</span>
              </div>
              <div className="bg-muted/30 border rounded-lg max-h-[300px] overflow-auto">
                {rtcLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">Join a room to start exchanging signaling messages.</p>
                ) : (
                  <div className="divide-y">
                    {rtcLog.map((entry, i) => (
                      <div key={i} className="flex items-start gap-2 px-3 py-1.5 text-xs">
                        <span className={cn('shrink-0 font-mono font-bold', entry.dir === 'in' ? 'text-emerald-500' : entry.dir === 'out' ? 'text-blue-500' : 'text-muted-foreground')}>
                          {entry.dir === 'in' ? '<<<' : entry.dir === 'out' ? '>>>' : '---'}
                        </span>
                        <span className="font-mono break-all flex-1">{entry.msg}</span>
                        <span className="text-muted-foreground shrink-0 text-[10px]">{new Date(entry.ts).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {rtcLog.length > 0 && (
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setRtcLog([])}>Clear log</Button>
              )}
              <p className="text-[11px] text-muted-foreground">
                Signaling-only — actual media is peer-to-peer. Server relays <span className="font-mono">offer</span> / <span className="font-mono">answer</span> / <span className="font-mono">ice-candidate</span> messages between joined peers.
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── Webhook Builder ── */}
        {protocol === 'webhook' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <WebhookIcon className="h-4 w-4 text-orange-500" />
                  <span className="text-sm font-medium">Webhook Test Publisher</span>
                  <span className="text-xs text-muted-foreground font-mono">POST /api/dev/webhook/publish</span>
                </div>
                <Button onClick={executeWebhook} disabled={loading || !whEvent.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Publish
                </Button>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Event name</h4>
                <Input value={whEvent} onChange={(e) => setWhEvent(e.target.value)} placeholder="invoice:paid" className="h-8 text-xs font-mono" />
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Payload (JSON)</h4>
                <textarea value={whPayload} onChange={(e) => setWhPayload(e.target.value)} className="w-full h-28 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "id": "..." }' spellCheck={false} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Publishes an event on the internal bus for the current tenant. Any matching <span className="font-mono">WebhookSubscription</span> fires an HMAC-signed POST. Inspect results in the <span className="font-mono">webhook_deliveries</span> table.
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── JSON-RPC Builder ── */}
        {protocol === 'jsonrpc' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Braces className="h-4 w-4 text-orange-500" />
                  <span className="text-sm font-medium">JSON-RPC 2.0</span>
                  <span className="text-xs text-muted-foreground font-mono">POST /api/jsonrpc</span>
                </div>
                <Button onClick={executeJsonRpc} disabled={loading || !rpcMethod.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Execute
                </Button>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Method</h4>
                <Select value={rpcMethod} onValueChange={setRpcMethod}>
                  <SelectTrigger className="h-8 text-xs font-mono"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RPC_METHODS.map((m) => (
                      <SelectItem key={m.method} value={m.method} className="text-xs font-mono">{m.method}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Params (JSON)</h4>
                <textarea value={rpcParams} onChange={(e) => setRpcParams(e.target.value)} className="w-full h-28 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "model": "companies" }' spellCheck={false} />
              </div>
              <div className="bg-muted/30 border rounded-lg p-3">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Preview</h4>
                <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap">{JSON.stringify({ jsonrpc: '2.0', method: rpcMethod, params: (() => { try { return JSON.parse(rpcParams) } catch { return {} } })(), id: 1 }, null, 2)}</pre>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Batch API Builder ── */}
        {protocol === 'batch' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <AuthConfigBar />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-violet-500" />
                  <span className="text-sm font-medium">Batch API</span>
                  <span className="text-xs text-muted-foreground font-mono">POST /api/v1/batch</span>
                </div>
                <Button onClick={executeBatch} disabled={loading || !batchRequests.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Execute
                </Button>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Batch Request (JSON)</h4>
                <textarea value={batchRequests} onChange={(e) => setBatchRequests(e.target.value)} className="w-full h-48 font-mono text-xs bg-muted/50 border rounded-lg p-3 resize-y focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground" placeholder='{ "requests": [...] }' spellCheck={false} />
              </div>
              <div className="bg-muted/30 border rounded-lg p-3">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Preview</h4>
                <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap max-h-[120px] overflow-auto">{(() => { try { return JSON.stringify(JSON.parse(batchRequests), null, 2) } catch { return batchRequests } })()}</pre>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── SSE Builder ── */}
        {protocol === 'sse' && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Podcast className="h-4 w-4 text-emerald-500" />
                  <span className="text-sm font-medium">Server-Sent Events</span>
                  <span className="text-xs text-muted-foreground font-mono">GET /api/v1/events/stream</span>
                </div>
              </div>
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Subscribe to models</h4>
                  <Input value={sseModels} onChange={(e) => setSseModels(e.target.value)} placeholder="* or orders,users" className="h-8 font-mono text-xs" />
                </div>
                {sseConnected ? (
                  <Button onClick={sseDisconnect} variant="destructive" size="sm" className="h-8 gap-1.5 px-4">
                    <XCircle className="h-3.5 w-3.5" /> Disconnect
                  </Button>
                ) : (
                  <Button onClick={sseConnect} size="sm" className="h-8 gap-1.5 px-4">
                    <Podcast className="h-3.5 w-3.5" /> Connect
                  </Button>
                )}
              </div>
              {/* Connection status */}
              <div className="flex items-center gap-2 text-xs">
                <span className={cn('h-2 w-2 rounded-full', sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30')} />
                <span className="text-muted-foreground">{sseConnected ? 'Connected — listening for events' : 'Disconnected'}</span>
              </div>
              {/* Event log */}
              <div className="bg-muted/30 border rounded-lg max-h-[350px] overflow-auto">
                {sseLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">No events yet. Connect to start listening.</p>
                ) : (
                  <div className="divide-y">
                    {sseLog.map((entry, i) => (
                      <div key={i} className="flex items-start gap-2 px-3 py-1.5 text-xs">
                        <Badge variant="outline" className={cn('text-[9px] px-1 py-0 shrink-0 font-mono',
                          entry.event === 'record:created' ? 'text-emerald-600 border-emerald-300' :
                          entry.event === 'record:updated' ? 'text-amber-600 border-amber-300' :
                          entry.event === 'record:deleted' ? 'text-red-600 border-red-300' :
                          entry.event === 'connected' ? 'text-blue-600 border-blue-300' :
                          entry.event === 'heartbeat' ? 'text-muted-foreground' :
                          'text-muted-foreground'
                        )}>{entry.event}</Badge>
                        <span className="font-mono break-all flex-1 text-muted-foreground">{entry.data}</span>
                        <span className="text-muted-foreground shrink-0 text-[10px]">{new Date(entry.ts).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {sseLog.length > 0 && (
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setSseLog([])}>Clear log</Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── OAuth2 Builder ── */}
        {protocol === 'oauth2' && (
          <Card>
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-medium">OAuth2 Provider</span>
                <span className="text-xs text-muted-foreground font-mono">POST /api/oauth2/token</span>
              </div>

              {/* Grant type */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Grant Type</h4>
                <div className="flex gap-1">
                  {(['client_credentials', 'refresh_token'] as const).map((gt) => (
                    <Button
                      key={gt}
                      variant={oauth2GrantType === gt ? 'secondary' : 'ghost'}
                      size="sm"
                      className="h-7 text-xs font-mono"
                      onClick={() => setOauth2GrantType(gt)}
                    >
                      {gt}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Client credentials */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Client Credentials</h4>
                <div className="grid grid-cols-2 gap-2">
                  <Input value={oauth2ClientId} onChange={(e) => setOauth2ClientId(e.target.value)} placeholder="Client ID" className="h-8 text-xs font-mono" />
                  <Input value={oauth2ClientSecret} onChange={(e) => setOauth2ClientSecret(e.target.value)} placeholder="Client Secret" type="password" className="h-8 text-xs font-mono" />
                </div>
              </div>

              {/* Scope */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Scope</h4>
                <Input value={oauth2Scope} onChange={(e) => setOauth2Scope(e.target.value)} placeholder="read write" className="h-8 text-xs font-mono" />
              </div>

              {/* Refresh token (only for refresh_token grant) */}
              {oauth2GrantType === 'refresh_token' && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Refresh Token</h4>
                  <Input value={oauth2RefreshToken} onChange={(e) => setOauth2RefreshToken(e.target.value)} placeholder="Paste refresh token..." className="h-8 text-xs font-mono" />
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2">
                <Button onClick={executeOAuth2Token} disabled={loading || !oauth2ClientId.trim()} size="sm" className="h-8 gap-1.5 px-4">
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Key className="h-3.5 w-3.5" />}
                  Get Token
                </Button>
                <Button variant="outline" onClick={oauth2Introspect} disabled={loading} size="sm" className="h-8 gap-1.5 px-3 text-xs">
                  <Search className="h-3 w-3" /> Introspect
                </Button>
                <Button variant="outline" onClick={oauth2Revoke} disabled={loading} size="sm" className="h-8 gap-1.5 px-3 text-xs">
                  <XCircle className="h-3 w-3" /> Revoke
                </Button>
              </div>

              {/* Preview */}
              <div className="bg-muted/30 border rounded-lg p-3">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Request Preview</h4>
                <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap">{`POST /api/oauth2/token\nContent-Type: application/x-www-form-urlencoded\n\ngrant_type=${oauth2GrantType}&client_id=${oauth2ClientId || '<client_id>'}${oauth2ClientSecret ? '&client_secret=***' : ''}${oauth2GrantType === 'client_credentials' ? `&scope=${oauth2Scope}` : `&refresh_token=${oauth2RefreshToken || '<token>'}`}`}</pre>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Auth Builder ── */}
        {protocol === 'auth' && (
          <Card>
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-500" />
                <span className="text-sm font-medium">Authentication</span>
              </div>

              {/* Login form */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Login</h4>
                <div className="flex gap-2">
                  <Input value={authUsername} onChange={(e) => setAuthUsername(e.target.value)} placeholder="Username" className="flex-1 h-8 text-xs" />
                  <Input value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Password" type="password" className="flex-1 h-8 text-xs" />
                  <Button onClick={authLogin} disabled={loading || !authUsername.trim() || !authPassword.trim()} size="sm" className="h-8 gap-1.5 px-4">
                    {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                    Login
                  </Button>
                </div>
              </div>

              {/* Current token */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current Token</h4>
                <div className="flex gap-2 items-center">
                  <div className="flex-1 bg-muted/50 border rounded-lg px-3 py-1.5 font-mono text-xs truncate">
                    {authToken ? `${authToken.slice(0, 20)}...${authToken.slice(-10)}` : 'No token'}
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={copyToken}>
                    {copiedToken ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </Button>
                </div>
                <Input value={authToken} onChange={(e) => setAuthToken(e.target.value)} className="h-7 text-xs font-mono" placeholder="Paste or edit token..." />
              </div>

              {/* Quick actions */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quick Actions</h4>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={authProfile} disabled={loading}>
                    <User className="h-3 w-3" /> Get Profile
                  </Button>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={authVerify} disabled={loading}>
                    <Check className="h-3 w-3" /> Verify Token
                  </Button>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={authRefresh} disabled={loading}>
                    <RefreshCw className="h-3 w-3" /> Refresh Token
                  </Button>
                  <Button variant="destructive" size="sm" className="h-7 text-xs gap-1.5" onClick={authLogout} disabled={loading}>
                    <LogOut className="h-3 w-3" /> Logout
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Shared Error ── */}
        {error && (
          <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="text-xs">{error}</span>
          </div>
        )}

        {/* ── Shared Response Panel ── */}
        {response && protocol !== 'websocket' && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className={cn('text-sm font-bold', getStatusColor(response.status))}>{response.status} {response.statusText}</span>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{response.duration}ms</span>
                  <span>{formatBytes(response.size)}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={copyResponse}>
                    {copiedRes ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </Button>
                </div>
              </div>
              <div className="flex gap-1 mt-2">
                <Button variant={responseTab === 'body' ? 'secondary' : 'ghost'} size="sm" className="h-6 text-xs" onClick={() => setResponseTab('body')}>{t('base.admin.body')}</Button>
                <Button variant={responseTab === 'headers' ? 'secondary' : 'ghost'} size="sm" className="h-6 text-xs" onClick={() => setResponseTab('headers')}>{t('base.admin.headers_count', { count: Object.keys(response.headers).length })}</Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {responseTab === 'body' ? (
                <div className="max-h-[400px] overflow-auto">
                  <pre className="text-xs font-mono p-4 whitespace-pre-wrap break-all">{typeof response.body === 'string' ? response.body : JSON.stringify(response.body, null, 2)}</pre>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow className="bg-muted/30"><TableHead className="text-xs">{t('base.admin.col_header')}</TableHead><TableHead className="text-xs">{t('base.admin.col_value')}</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {Object.entries(response.headers).map(([k, v]) => (
                        <TableRow key={k}><TableCell className="font-mono text-xs py-1.5 font-medium">{k}</TableCell><TableCell className="font-mono text-xs py-1.5 text-muted-foreground break-all">{v}</TableCell></TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── History ── */}
        {history.length > 0 && (
          <div className="border rounded-lg overflow-hidden">
            <button onClick={() => setShowHistory(!showHistory)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/50 transition-colors">
              {showHistory ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              {t('base.admin.recent_requests', { count: history.length })}
            </button>
            {showHistory && (
              <div className="border-t">
                {history.map((h, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 text-xs">
                    <Badge variant="outline" className="text-[9px] px-1 py-0 shrink-0">{h.protocol}</Badge>
                    <span className="font-mono text-muted-foreground truncate flex-1">{h.label}</span>
                    <span className={cn('font-mono font-medium', getStatusColor(h.status))}>{h.status}</span>
                    <span className="text-muted-foreground">{h.duration}ms</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          <kbd className="px-1.5 py-0.5 rounded border bg-muted text-[10px] font-mono">{t('base.admin.ctrl_enter')}</kbd> {t('base.admin.send_hint')}
        </p>
      </div>
    </div>
  )
}

// ── Small UI Helpers ──

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="text-muted-foreground">{icon}</div>
        <div>
          <p className="text-lg font-semibold tabular-nums leading-none">{value}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function MicroBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn(
      'inline-flex items-center px-1.5 py-0 rounded text-[10px] font-medium bg-muted text-muted-foreground',
      className
    )}>
      {children}
    </span>
  )
}

function formatCellValue(value: any): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
