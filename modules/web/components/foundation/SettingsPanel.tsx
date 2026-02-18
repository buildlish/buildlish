import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import { Save, Loader2, Palette, Moon, Sun } from 'lucide-react'
import { useThemeStore } from '@/stores/theme'

interface SettingsPanelProps {
  token: string
}

interface SettingField {
  id?: string
  key: string
  label: string
  type: 'string' | 'number' | 'boolean' | 'date' | 'json' | 'array'
  value: any
  category: string
  description?: string
  options?: any
  validation?: any
  isReadOnly?: boolean
  isRequired?: boolean
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ token }) => {
  const [settings, setSettings] = useState<SettingField[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { theme, setTheme, direction, setDirection, primaryColor, setPrimaryColor, radius, setRadius } = useThemeStore()

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/data/Setting', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()
          setSettings(data.data || [])
        }
      } catch (error) {
        console.error('Error fetching settings:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchSettings()
  }, [token])

  const handleSave = async () => {
    setSaving(true)
    try {
      const promises = settings.map(setting =>
        fetch(`http://localhost:3000/api/data/Setting/${setting.id || ''}`, {
          method: setting.id ? 'PUT' : 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            scope: 'system',
            module: 'base',
            category: setting.category,
            key: setting.key,
            value: setting.value,
            type: setting.type,
            label: setting.label,
            description: setting.description,
            options: setting.options,
            validation: setting.validation,
            isReadOnly: setting.isReadOnly,
            isRequired: setting.isRequired
          })
        })
      )

      await Promise.all(promises)
      toast.success('Settings saved successfully')
    } catch (error) {
      console.error('Error saving settings:', error)
      toast.error('Error saving settings')
    } finally {
      setSaving(false)
    }
  }

  const updateSetting = (index: number, value: any) => {
    const newSettings = [...settings]
    if (newSettings[index]) {
      newSettings[index].value = value
    }
    setSettings(newSettings)
  }

  const renderField = (setting: SettingField, index: number) => {
    const { type, label, value, isReadOnly } = setting

    switch (type) {
      case 'boolean':
        return (
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">{label}</Label>
              {setting.description && (
                <p className="text-xs text-muted-foreground">{setting.description}</p>
              )}
            </div>
            <Switch
              checked={!!value}
              onCheckedChange={(checked) => !isReadOnly && updateSetting(index, checked)}
              disabled={isReadOnly}
            />
          </div>
        )

      case 'number':
        return (
          <div className="space-y-2">
            <Label>{label}</Label>
            <Input
              type="number"
              value={value || ''}
              onChange={(e) => updateSetting(index, Number(e.target.value))}
              disabled={isReadOnly}
            />
          </div>
        )

      case 'date':
        return (
          <div className="space-y-2">
            <Label>{label}</Label>
            <Input
              type="date"
              value={value || ''}
              onChange={(e) => updateSetting(index, e.target.value)}
              disabled={isReadOnly}
            />
          </div>
        )

      default:
        return (
          <div className="space-y-2">
            <Label>{label}</Label>
            <Input
              type="text"
              value={value || ''}
              onChange={(e) => updateSetting(index, e.target.value)}
              disabled={isReadOnly}
            />
          </div>
        )
    }
  }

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

  const groupedSettings = settings.reduce((acc, setting) => {
    const category = setting.category || 'General'
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push(setting)
    return acc
  }, {} as Record<string, SettingField[]>)

  const presetColors = [
    { name: 'Blue', value: '221.2 83.2% 53.3%' },
    { name: 'Slate', value: '215 20.2% 65.1%' },
    { name: 'Violet', value: '263 70% 50.4%' },
    { name: 'Green', value: '142 76% 36.3%' },
    { name: 'Orange', value: '24.6 95% 53.1%' },
    { name: 'Rose', value: '346.8 77.2% 49.8%' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">System Settings</h2>
          <p className="text-muted-foreground">Configure your ERP system preferences</p>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      {/* Theme Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" />
            Theme Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Dark / Light Mode */}
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Appearance</Label>
              <p className="text-xs text-muted-foreground">Toggle between light and dark mode</p>
            </div>
            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-muted-foreground" />
              <Switch
                checked={theme === 'dark'}
                onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
              />
              <Moon className="h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          <Separator />

          {/* Direction */}
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Text Direction</Label>
              <p className="text-xs text-muted-foreground">Switch between LTR and RTL layout</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">LTR</span>
              <Switch
                checked={direction === 'rtl'}
                onCheckedChange={(checked) => setDirection(checked ? 'rtl' : 'ltr')}
              />
              <span className="text-xs text-muted-foreground">RTL</span>
            </div>
          </div>

          <Separator />

          {/* Primary Color */}
          <div>
            <Label className="text-sm font-medium">Primary Color</Label>
            <p className="text-xs text-muted-foreground mb-3">Choose your brand color</p>
            <div className="flex flex-wrap gap-3">
              {presetColors.map((color) => (
                <button
                  key={color.name}
                  onClick={() => setPrimaryColor(color.value)}
                  className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-colors ${
                    primaryColor === color.value ? 'border-primary' : 'border-transparent hover:border-muted'
                  }`}
                >
                  <div
                    className="h-8 w-8 rounded-full"
                    style={{ backgroundColor: `hsl(${color.value})` }}
                  />
                  <span className="text-xs text-muted-foreground">{color.name}</span>
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Border Radius */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Border Radius</Label>
            <p className="text-xs text-muted-foreground mb-3">Adjust corner roundness</p>
            <div className="flex gap-2">
              {['0', '0.3rem', '0.5rem', '0.75rem', '1rem'].map((r) => (
                <Button
                  key={r}
                  variant={radius === r ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setRadius(r)}
                >
                  {r === '0' ? 'None' : r}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Model-driven Settings */}
      {Object.keys(groupedSettings).length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <h3 className="text-lg font-medium mb-2">No Settings Available</h3>
            <p className="text-muted-foreground">Settings will be automatically discovered from the Setting model.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Object.entries(groupedSettings).map(([category, categorySettings]) => (
            <Card key={category}>
              <CardHeader>
                <CardTitle className="text-base">
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {categorySettings.map((setting) => (
                    <div key={setting.key}>
                      {renderField(setting, settings.indexOf(setting))}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
