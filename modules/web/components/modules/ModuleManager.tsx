import React, { useState, useEffect } from 'react'
import { ModuleCard } from './ModuleCard'
import { ModuleDetails } from './ModuleDetails'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { Search, Store } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface Module {
  id: string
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
  const { t } = useTranslation()

  const isSystemModule = (moduleId: string) => {
    return moduleId === 'base' || moduleId === 'web'
  }

  useEffect(() => {
    const fetchModules = async () => {
      try {
        const response = await fetch('/api/modules', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()
          const fetchedModules = data.modules || []

          setModules(fetchedModules.map((module: Module) => {
            if (isSystemModule(module.id)) {
              return { ...module, status: 'installed' as const, enabled: true }
            }
            return module
          }))
        } else {
          console.error('Failed to fetch modules')
          setModules([])
        }
      } catch (error) {
        console.error('Error fetching modules:', error)
        setModules([])
      } finally {
        setLoading(false)
      }
    }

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

  const handleModuleAction = async (moduleId: string, action: 'install' | 'uninstall' | 'enable' | 'disable' | 'upgrade') => {
    if (isSystemModule(moduleId) && (action === 'uninstall' || action === 'disable')) {
      toast.error(t('base.module.system_module'))
      return
    }

    setModules(prev => prev.map(module => {
      if (module.id === moduleId) {
        switch (action) {
          case 'install':
            return { ...module, status: 'installing' as const }
          case 'enable':
            return { ...module, enabled: true }
          case 'disable':
            return { ...module, enabled: false }
          case 'upgrade':
            return { ...module, status: 'upgrading' as const }
          default:
            return module
        }
      }
      return module
    }))

    try {
      const response = await fetch(`/api/modules/${moduleId}/${action}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      })

      if (response.ok) {
        setTimeout(() => {
          setModules(prev => prev.map(module => {
            if (module.id === moduleId) {
              if (action === 'install') {
                return { ...module, status: 'installed' as const, enabled: true }
              } else if (action === 'upgrade') {
                return { ...module, status: 'installed' as const, version: '2.0.0' }
              }
            }
            return module
          }))
        }, 2000)
      }
    } catch (error) {
      console.error(`Error ${action}ing module:`, error)
      setTimeout(() => {
        setModules(prev => prev.map(module => {
          if (module.id === moduleId) {
            if (action === 'install') {
              return { ...module, status: 'installed' as const, enabled: true }
            } else if (action === 'upgrade') {
              return { ...module, status: 'installed' as const, version: '2.0.0' }
            }
          }
          return module
        }))
      }, 2000)
    }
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
        <Button>
          <Store className="h-4 w-4" />
          {t('base.action.browse_store')}
        </Button>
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
    </div>
  )
}
