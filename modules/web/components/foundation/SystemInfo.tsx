import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Database, Server, HardDrive, Trash2, Download, FileText, Wrench } from 'lucide-react'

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

  useEffect(() => {
    const fetchSystemInfo = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/system/info', {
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
        Unable to load system information
      </div>
    )
  }

  const memoryPercent = (parseFloat(systemData.memory.used) / parseFloat(systemData.memory.total)) * 100

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">System Information</h2>
        <p className="text-muted-foreground">Monitor your system health and performance</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Application Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Server className="h-4 w-4" />
              Application
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Version</span>
              <span className="font-medium text-sm">{systemData.version}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Uptime</span>
              <span className="font-medium text-sm">{systemData.uptime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Node.js Version</span>
              <span className="font-medium text-sm">{systemData.nodeVersion}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Platform</span>
              <span className="font-medium text-sm">{systemData.platform}</span>
            </div>
          </CardContent>
        </Card>

        {/* Memory Usage */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HardDrive className="h-4 w-4" />
              Memory Usage
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Total Memory</span>
              <span className="font-medium text-sm">{systemData.memory.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Used Memory</span>
              <span className="font-medium text-sm">{systemData.memory.used}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Free Memory</span>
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
              Database
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Type</span>
              <span className="font-medium text-sm">{systemData.database.type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Version</span>
              <span className="font-medium text-sm">{systemData.database.version}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Database Size</span>
              <span className="font-medium text-sm">{systemData.database.size}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Active Connections</span>
              <span className="font-medium text-sm">{systemData.database.connections}</span>
            </div>
          </CardContent>
        </Card>

        {/* Redis Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />
              Redis Cache
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Status</span>
              <Badge variant={systemData.redis.connected ? 'default' : 'destructive'}>
                {systemData.redis.connected ? 'Connected' : 'Disconnected'}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Memory Usage</span>
              <span className="font-medium text-sm">{systemData.redis.memory}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Total Keys</span>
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
              Clear Cache
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4" />
              Backup Database
            </Button>
            <Button variant="outline">
              <FileText className="h-4 w-4" />
              View Logs
            </Button>
            <Button variant="outline">
              <Wrench className="h-4 w-4" />
              Run Maintenance
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
