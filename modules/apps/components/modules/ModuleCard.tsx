import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, ShieldCheck, Trash2 } from 'lucide-react'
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
  size?: string
  lastUpdated?: string
}

interface ModuleCardProps {
  module: Module
  onAction: (moduleCode: string, action: 'install' | 'uninstall' | 'enable' | 'disable' | 'upgrade') => void
  onViewDetails: (module: Module) => void
  onValidate?: (moduleCode: string) => void
  validating?: boolean
}

export const ModuleCard: React.FC<ModuleCardProps> = ({ module, onAction, onViewDetails, onValidate, validating }) => {
  const { t } = useTranslation()

  const isSystemModule = (code: string) => {
    return code === 'base' || code === 'web'
  }

  const getStatusBadge = () => {
    switch (module.status) {
      case 'installed':
        return module.enabled
          ? <Badge variant="default">{t('base.module.active')}</Badge>
          : <Badge variant="secondary">{t('base.module.inactive')}</Badge>
      case 'available':
        return <Badge variant="outline">Available</Badge>
      case 'upgrading':
      case 'installing':
        return <Badge variant="secondary">{module.status}</Badge>
      default:
        return <Badge variant="secondary">{module.status}</Badge>
    }
  }

  const getActionButton = () => {
    if (module.status === 'installing' || module.status === 'upgrading') {
      return (
        <Button disabled className="w-full">
          <Loader2 className="h-4 w-4 animate-spin me-2" />
          {module.status === 'installing' ? t('base.msg.installing') : t('base.msg.upgrading')}
        </Button>
      )
    }

    if (module.status === 'installed') {
      return (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            size="sm"
            onClick={() => onAction(module.code, 'upgrade')}
          >
            {t('base.action.upgrade')}
          </Button>
          {!isSystemModule(module.code) && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onAction(module.code, 'uninstall')}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      )
    }

    return (
      <Button
        className="w-full"
        size="sm"
        onClick={() => onAction(module.code, 'install')}
      >
        {t('base.action.install')}
      </Button>
    )
  }

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-6">
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold truncate">{module.name}</h3>
            <p className="text-sm text-muted-foreground">{module.category}</p>
          </div>
          {getStatusBadge()}
        </div>

        <p className="text-sm text-muted-foreground mb-4 line-clamp-3">{module.description}</p>

        <div className="flex justify-between items-center text-xs text-muted-foreground mb-4">
          <span>v{module.version}</span>
          <span>{module.size}</span>
        </div>

        <div className="mb-4">
          <div className="flex flex-wrap gap-1">
            <Badge variant="secondary" className="text-xs">
              {module.models?.length ?? 0} models
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {module.views?.length ?? 0} views
            </Badge>
            {(module.dependencies?.length ?? 0) > 0 && (
              <Badge variant="outline" className="text-xs">
                {module.dependencies.length} deps
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {getActionButton()}
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              size="sm"
              onClick={() => onViewDetails(module)}
            >
              {t('base.action.view_details')}
            </Button>
            {onValidate && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onValidate(module.code)}
                disabled={validating}
              >
                {validating
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <ShieldCheck className="h-3.5 w-3.5" />}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
