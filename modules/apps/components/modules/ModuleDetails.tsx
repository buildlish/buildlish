import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useTranslation } from '@/lib/i18n'
import { VersionHistory } from '@/components/versions/VersionHistory'
import { DevOnly } from '@/lib/devMode'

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

interface ModuleDetailsProps {
  module: Module
  onClose: () => void
  onAction: (moduleId: string, action: 'install' | 'uninstall' | 'enable' | 'disable' | 'upgrade') => void
}

export const ModuleDetails: React.FC<ModuleDetailsProps> = ({ module, onClose, onAction }) => {
  const { t } = useTranslation()

  const isSystemModule = (code: string) => {
    return code === 'base' || code === 'web'
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{module.name}</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {module.category} &bull; v{module.version}
          </p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Overview */}
          <div>
            <h3 className="text-base font-semibold mb-3">{t('base.module.overview')}</h3>
            <p className="text-muted-foreground mb-4">{module.description}</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-3">
                  <div className="text-xs text-muted-foreground">{t('base.field.version')}</div>
                  <div className="font-medium text-sm">{module.version}</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3">
                  <div className="text-xs text-muted-foreground">{t('base.field.author')}</div>
                  <div className="font-medium text-sm">{module.author}</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3">
                  <div className="text-xs text-muted-foreground">{t('base.field.size')}</div>
                  <div className="font-medium text-sm">{module.size}</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3">
                  <div className="text-xs text-muted-foreground">{t('base.field.last_updated')}</div>
                  <div className="font-medium text-sm">{module.lastUpdated}</div>
                </CardContent>
              </Card>
            </div>
          </div>

          <Separator />

          {/* Technical / developer-only sections. End users see the
           *  description, version, category, and the install/uninstall
           *  actions — they shouldn't have to make sense of internal
           *  table names, view IDs, or migration history. Admins who
           *  need this flip on Developer Mode from the user menu. */}
          <DevOnly>
            {module.dependencies.length > 0 && (
              <>
                <div>
                  <h3 className="text-base font-semibold mb-3">{t('base.module.dependencies')}</h3>
                  <div className="flex flex-wrap gap-2">
                    {module.dependencies.map((dep) => (
                      <Badge key={dep} variant="outline">{dep}</Badge>
                    ))}
                  </div>
                </div>
                <Separator />
              </>
            )}

            <div>
              <h3 className="text-base font-semibold mb-3">{t('base.module.data_models')}</h3>
              <div className="space-y-3">
                {module.models.map((model) => (
                  <Card key={model}>
                    <CardContent className="p-4">
                      <h4 className="font-medium mb-2">{model}</h4>
                      {module.fields[model] && (
                        <div className="flex flex-wrap gap-2">
                          {module.fields[model].map((field: string) => (
                            <Badge key={field} variant="secondary" className="text-xs">
                              {field}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <Separator />

            <div>
              <h3 className="text-base font-semibold mb-3">{t('base.module.views')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {module.views.map((view) => (
                  <Card key={view}>
                    <CardContent className="p-3">
                      <span className="font-medium text-sm">{view.replace(/_/g, ' ')}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <Separator />

            {/* Version History — universal timeline from /api/v1/versions */}
            <VersionHistory resourceType="module" resourceId={module.code} />
          </DevOnly>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {module.status === 'available' && (
            <Button
              onClick={() => {
                onAction(module.code, 'install')
                onClose()
              }}
            >
              {t('base.module.install_module')}
            </Button>
          )}
          {module.status === 'installed' && (
            <>
              {!isSystemModule(module.code) ? (
                <Button
                  variant={module.enabled ? 'destructive' : 'default'}
                  onClick={() => {
                    onAction(module.code, module.enabled ? 'disable' : 'enable')
                    onClose()
                  }}
                >
                  {module.enabled ? t('base.action.disable') : t('base.action.enable')}
                </Button>
              ) : (
                <Button variant="secondary" disabled>
                  {t('base.module.system_module')}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  onAction(module.code, 'upgrade')
                  onClose()
                }}
              >
                {t('base.action.upgrade')}
              </Button>
            </>
          )}
          <Button variant="outline" onClick={onClose}>
            {t('base.action.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
