/**
 * Federation → Services page
 *
 * Lists every service registered with the gateway: the local in-process
 * gateway itself plus any standalone microservices that registered via
 * POST /internal/services/register. For each service we show health,
 * language, base URL, and the table names it owns.
 *
 * Backed by GET /api/v1/services (added in modules/web/src/index.ts).
 */
import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Boxes, RefreshCw, Globe, Server, Database, AlertTriangle, CheckCircle2, HelpCircle,
} from 'lucide-react'
import { toast } from 'sonner'

interface ServiceSummary {
  code: string
  name: string
  language: string
  baseUrl: string
  status: 'healthy' | 'unhealthy' | 'unknown'
  models: string[]
  registeredAt: string
  lastHealthCheck?: string
}

interface PageProps {
  token: string
}

const STATUS_META: Record<string, { label: string; icon: any; cls: string }> = {
  healthy:   { label: 'Healthy',   icon: CheckCircle2,  cls: 'bg-success/10 text-success border-success/20' },
  unhealthy: { label: 'Unhealthy', icon: AlertTriangle, cls: 'bg-destructive/10 text-destructive border-destructive/20' },
  unknown:   { label: 'Unknown',   icon: HelpCircle,    cls: 'bg-muted text-muted-foreground border-border' },
}

export default function FederationServices({ token }: PageProps) {
  const [services, setServices] = useState<ServiceSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    setRefreshing(true)
    setError(null)
    try {
      const res = await fetch('/api/v1/services', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = await res.json()
      if (!res.ok || !body.success) {
        throw new Error(body.error || `HTTP ${res.status}`)
      }
      setServices(body.data as ServiceSummary[])
    } catch (err: any) {
      setError(err.message)
      toast.error(`Failed to load services: ${err.message}`)
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const totalModels = services?.reduce((acc, s) => acc + s.models.length, 0) ?? 0
  const healthy   = services?.filter((s) => s.status === 'healthy').length ?? 0
  const unhealthy = services?.filter((s) => s.status === 'unhealthy').length ?? 0

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Boxes className="h-5 w-5 text-primary" />
            Registered Services
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Every gateway-routed Buildlish microservice. Models on this list are auto-proxied through
            the gateway with circuit breakers, distributed tracing, and adaptive timeouts.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={refreshing}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryStat label="Services" value={services?.length ?? '-'} icon={Server} />
        <SummaryStat label="Models" value={totalModels} icon={Database} />
        <SummaryStat label="Healthy" value={healthy} icon={CheckCircle2} accent="text-success" />
        <SummaryStat label="Unhealthy" value={unhealthy} icon={AlertTriangle} accent={unhealthy > 0 ? 'text-destructive' : 'text-muted-foreground'} />
      </div>

      {error && (
        <Card className="border-destructive/30">
          <CardContent className="py-3 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {services === null && !error && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-md" />)}
        </div>
      )}

      {services?.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center">
            <Boxes className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm font-medium">No remote services registered</p>
            <p className="text-xs text-muted-foreground mt-1">
              All models run on this gateway. Register a standalone microservice
              via POST /internal/services/register to see it here.
            </p>
          </CardContent>
        </Card>
      )}

      {services && services.length > 0 && (
        <ScrollArea className="max-h-[calc(100vh-280px)]">
          <div className="space-y-3">
            {services.map((svc) => (
              <ServiceRow key={svc.code} service={svc} />
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  )
}

function SummaryStat({
  label, value, icon: Icon, accent = 'text-foreground',
}: {
  label: string; value: number | string; icon: any; accent?: string
}) {
  return (
    <Card>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="rounded-md bg-muted p-2">
          <Icon className={`h-4 w-4 ${accent}`} />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className={`text-lg font-semibold ${accent}`}>{value}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function ServiceRow({ service }: { service: ServiceSummary }) {
  const meta = STATUS_META[service.status] || STATUS_META.unknown!
  const StatusIcon = meta.icon
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2">
              {service.name}
              <Badge variant="outline" className="text-[10px] h-4 px-1 font-mono">{service.code}</Badge>
              <Badge variant="secondary" className="text-[10px] h-4 px-1">{service.language}</Badge>
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5 mt-1">
              <Globe className="h-3 w-3" />
              <code className="text-[11px]">{service.baseUrl}</code>
            </CardDescription>
          </div>
          <Badge className={`shrink-0 ${meta.cls}`}>
            <StatusIcon className="h-3 w-3 mr-1" />
            {meta.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="space-y-2">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
              Models ({service.models.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {service.models.map((m) => (
                <Badge key={m} variant="outline" className="text-[11px] font-mono h-5 px-1.5">
                  {m}
                </Badge>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
            <div>Registered: {new Date(service.registeredAt).toLocaleString()}</div>
            <div>
              Last health check:{' '}
              {service.lastHealthCheck ? new Date(service.lastHealthCheck).toLocaleString() : '—'}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
