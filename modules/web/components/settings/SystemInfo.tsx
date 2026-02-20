import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Database, Server, HardDrive, Trash2, Download, FileText, Wrench } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface SystemInfoProps {
  token: string
}

interface SystemData {
  version: string
  uptime: string
  nodeVersion: string
  platform: string
  memory: {
    total: string
    used: string
    free: string
  }
  database: {
    type: string
    version: string
    size: string
    connections: number
  }
  redis: {
    connected: boolean
    memory: string
    keys: number
  }
}

export const SystemInfo: React.FC<SystemInfoProps> = ({ token }) => {
  const [systemData, setSystemData] = useState<SystemData | null>(null)
  const [loading, setLoading] = useState(true)
  const { t } = useTranslation()

  useEffect(() => {
    const fetchSystemInfo = async () => {
      try {
        const response = await fetch('/api/system/info', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()
          setSystemData(data.system)
        }
      } catch (error) {
        console.error('Error fetching system info:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchSystemInfo()
  }, [token])

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    )
  }

  if (!systemData) {
    return (
      <div className="text-center text-muted-foreground py-12">
        {t('base.msg.load_failed')}
      </div>
    )
  }

  const memoryPercent = (parseFloat(systemData.memory.used) / parseFloat(systemData.memory.total)) * 100

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">{t('base.sysinfo.title')}</h2>
        <p className="text-muted-foreground">{t('base.sysinfo.description')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Application Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Server className="h-4 w-4" />
              {t('base.sysinfo.application')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.field.version')}</span>
              <span className="font-medium text-sm">{systemData.version}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.uptime')}</span>
              <span className="font-medium text-sm">{systemData.uptime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.nodejs_version')}</span>
              <span className="font-medium text-sm">{systemData.nodeVersion}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.platform')}</span>
              <span className="font-medium text-sm">{systemData.platform}</span>
            </div>
          </CardContent>
        </Card>

        {/* Memory Usage */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HardDrive className="h-4 w-4" />
              {t('base.sysinfo.memory')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.total_memory')}</span>
              <span className="font-medium text-sm">{systemData.memory.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.used_memory')}</span>
              <span className="font-medium text-sm">{systemData.memory.used}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.free_memory')}</span>
              <span className="font-medium text-sm">{systemData.memory.free}</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all"
                style={{ width: `${memoryPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Database Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />
              {t('base.sysinfo.database')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.field.type')}</span>
              <span className="font-medium text-sm">{systemData.database.type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.field.version')}</span>
              <span className="font-medium text-sm">{systemData.database.version}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.db_size')}</span>
              <span className="font-medium text-sm">{systemData.database.size}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.active_connections')}</span>
              <span className="font-medium text-sm">{systemData.database.connections}</span>
            </div>
          </CardContent>
        </Card>

        {/* Redis Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />
              {t('base.sysinfo.redis')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.field.status')}</span>
              <Badge variant={systemData.redis.connected ? 'default' : 'destructive'}>
                {systemData.redis.connected ? t('base.sysinfo.connected') : t('base.sysinfo.disconnected')}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.redis_memory')}</span>
              <span className="font-medium text-sm">{systemData.redis.memory}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">{t('base.sysinfo.total_keys')}</span>
              <span className="font-medium text-sm">{systemData.redis.keys}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">System Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline">
              <Trash2 className="h-4 w-4" />
              {t('base.action.clear_cache')}
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4" />
              {t('base.action.backup_database')}
            </Button>
            <Button variant="outline">
              <FileText className="h-4 w-4" />
              {t('base.action.view_logs')}
            </Button>
            <Button variant="outline">
              <Wrench className="h-4 w-4" />
              {t('base.action.run_maintenance')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
