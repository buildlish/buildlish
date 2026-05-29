import React, { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Moon, Sun, LogOut, Loader2, Save, User, Wrench } from 'lucide-react'
import { useThemeStore } from '@/stores/theme'
import { useDevMode } from '@/lib/devMode'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { FormValidationProvider, type FormValidationApi } from '@/lib/validation/FormValidationContext'
import { getWidget } from '@/lib/widgetRegistry'
import {
  StringField,
  EmailField,
  PasswordField,
  BooleanField,
  SelectionField,
  TextField,
  NumberField,
  DateField,
  Many2OneField,
  PhoneField,
  UrlField,
  ColorField,
  SlugField,
  HtmlField,
  TimeField,
  MoneyField,
  JsonField,
  FileField,
  UuidField,
} from '../views/fields'
import type { GroupDefinition, LayoutDefinition } from '@/types/view.types'

interface MyAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: any
  token: string
  onLogout: () => void
  onUserUpdated: (user: any) => void
}

/** Single-row toggle. Hidden for non-developers so the dropdown stays
 *  uncluttered for the typical end user — the row appears only after
 *  an admin grants the user the `developer` group. */
const DevModeToggleRow: React.FC = () => {
  const { isDeveloper, isDevMode, toggleDevMode } = useDevMode()
  if (!isDeveloper) return null
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-sm font-medium flex items-center gap-2">
        <Wrench className="h-4 w-4" />
        Developer mode
      </span>
      <Button
        variant={isDevMode ? 'default' : 'outline'}
        size="sm"
        onClick={toggleDevMode}
      >
        {isDevMode ? 'On' : 'Off'}
      </Button>
    </div>
  )
}

export const MyAccountDialog: React.FC<MyAccountDialogProps> = ({
  open,
  onOpenChange,
  user,
  token,
  onLogout,
  onUserUpdated,
}) => {
  const { t } = useTranslation()
  const { theme, setTheme } = useThemeStore()
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  // FormValidationProvider mirrors its api here so handleSave can run
  // validateAll() before sending PUT /api/auth/profile. Inline errors
  // render under each field via renderField's wrapper.
  const validationApiRef = useRef<FormValidationApi | null>(null)
  const [definition, setDefinition] = useState<any>(null)
  const [formData, setFormData] = useState<any>({})

  // Fallback definition when view hasn't been seeded yet
  const FALLBACK_DEFINITION = {
    id: 'user.modal', name: 'My Account', type: 'modal', model: 'User', edit: true,
    fields: {
      firstName: { type: 'string', string: 'First Name', required: true },
      lastName: { type: 'string', string: 'Last Name', required: true },
      displayName: { type: 'string', string: 'Display Name' },
      email: { type: 'email', string: 'Email', required: true },
      phone: { type: 'phone', string: 'Phone' },
      jobTitle: { type: 'string', string: 'Job Title' },
      languageId: { type: 'many2one', string: 'Language', relation: 'languages' },
      timezoneId: { type: 'many2one', string: 'Timezone', relation: 'timezones' },
    },
    layout: {
      header: [
        { string: 'Personal', columns: 2, fields: ['firstName', 'lastName', 'displayName', 'email', 'phone', 'jobTitle'] },
        { string: 'Preferences', columns: 2, fields: ['languageId', 'timezoneId'] },
      ],
    },
  }

  // The active definition: DB view if loaded, otherwise fallback
  const activeDefinition = definition || FALLBACK_DEFINITION

  // Fetch view definition + record data when dialog opens
  useEffect(() => {
    if (!open || !user?.id) return

    setLoading(true)

    const fetchData = async () => {
      try {
        // Fetch modal view definition + full user record in parallel
        const [viewRes, recordRes] = await Promise.all([
          fetch(`/api/views/user/modal`, {
            headers: { 'Authorization': `Bearer ${token}` },
          }),
          fetch(`/api/data/users/${user.id}`, {
            headers: { 'Authorization': `Bearer ${token}` },
          }),
        ])

        if (viewRes.ok) {
          const viewResult = await viewRes.json()
          if (viewResult.data) setDefinition(viewResult.data)
        }

        if (recordRes.ok) {
          const recordResult = await recordRes.json()
          setFormData(recordResult.data || {})
        }
      } catch {
        // silent fail — fallback definition still works
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [open, user?.id, token])

  const handleInputChange = (fieldName: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [fieldName]: value }))
  }

  const handleSave = async () => {
    if (!user?.id) return

    const api = validationApiRef.current
    if (api) {
      const ok = await api.submit(formData, () => true)
      if (ok === false) return
    }

    setSaving(true)
    try {
      // Build update payload from defined fields only
      const fieldNames = Object.keys(activeDefinition.fields || {})
      const updates: Record<string, any> = {}
      for (const name of fieldNames) {
        if (formData[name] !== undefined) {
          updates[name] = formData[name]
        }
      }

      const res = await fetch(`/api/auth/profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.message || t('base.msg.profile_failed'))
      }

      const result = await res.json()
      onUserUpdated(result.data || { ...user, ...updates })
      toast.success(t('base.msg.profile_updated'))
    } catch (err: any) {
      toast.error(err.message || t('base.msg.profile_failed'))
    } finally {
      setSaving(false)
    }
  }

  // ── Field rendering (same logic as FormView) ──────────────────────────

  const renderField = (fieldName: string, fieldDef: any) => {
    // Coerce null → '' so React doesn't warn about a controlled <input>
    // receiving null. Most field types (text, number, email, phone, ...)
    // bind `value` straight to a DOM input; BooleanField/UuidField below
    // override `value` explicitly so they're unaffected.
    const rawValue = formData[fieldName]
    const baseProps: any = {
      name: fieldName,
      label: fieldDef.string || fieldName,
      required: fieldDef.required,
      readonly: fieldDef.readonly,
      value: rawValue ?? '',
      onChange: (val: any) => handleInputChange(fieldName, val),
    }

    if (fieldDef.translate) {
      baseProps.translate = true
      baseProps.translations = formData[`${fieldName}__translations`] || {}
      baseProps.onTranslationsSave = (trans: Record<string, string>) => handleInputChange(fieldName, trans)
      baseProps.token = token
    }

    if (fieldDef.widget) {
      const RegisteredWidget = getWidget(fieldDef.widget)
      if (RegisteredWidget) {
        return <RegisteredWidget {...baseProps} fieldDef={fieldDef} formData={formData} token={token} />
      }
    }

    switch (fieldDef.type) {
      case 'char':
      case 'string':
      case 'varchar':
        return <StringField {...baseProps} placeholder={fieldDef.placeholder} maxLength={fieldDef.length} />
      case 'text':
        return <TextField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />
      case 'html':
        return <HtmlField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />
      case 'integer':
      case 'smallint':
      case 'serial':
      case 'number':
        return <NumberField {...baseProps} type="integer" min={fieldDef.min} max={fieldDef.max} step={fieldDef.step} />
      case 'float':
      case 'double':
      case 'real':
        return <NumberField {...baseProps} type="float" min={fieldDef.min} max={fieldDef.max} step={fieldDef.step} />
      case 'decimal':
      case 'numeric':
        return <NumberField {...baseProps} type="float" step={fieldDef.step || Math.pow(10, -(fieldDef.scale || 2))} />
      case 'money':
        return <MoneyField {...baseProps} currency={formData[`${fieldName}_currency`] || fieldDef.currency} />
      case 'boolean':
        return <BooleanField {...baseProps} value={!!formData[fieldName]} />
      case 'date':
        return <DateField {...baseProps} />
      case 'datetime':
      case 'timestamp':
      case 'timestamptz':
        return <DateField {...baseProps} includeTime />
      case 'time':
        return <TimeField {...baseProps} />
      case 'selection':
      case 'enum':
        return <SelectionField {...baseProps} options={fieldDef.selection || (fieldDef.enum || []).map((v: string) => [v, v])} />
      case 'many2one':
      case 'relation':
        return <Many2OneField {...baseProps} relation={fieldDef.relation || fieldDef.reference?.table} token={token} />
      case 'email':
        return <EmailField {...baseProps} placeholder={fieldDef.placeholder} />
      case 'phone':
        return <PhoneField {...baseProps} placeholder={fieldDef.placeholder} />
      case 'password':
        return <PasswordField {...baseProps} placeholder={fieldDef.placeholder} />
      case 'url':
        return <UrlField {...baseProps} placeholder={fieldDef.placeholder} />
      case 'slug':
        return <SlugField {...baseProps} placeholder={fieldDef.placeholder} />
      case 'color':
        return <ColorField {...baseProps} />
      case 'uuid':
        return <UuidField name={fieldName} label={fieldDef.string || fieldName} value={formData[fieldName]} readonly />
      case 'json':
      case 'jsonb':
        return <JsonField {...baseProps} rows={fieldDef.rows} />
      case 'bytea':
      case 'blob':
      case 'binary':
        return <FileField {...baseProps} accept={fieldDef.accept} />
      default:
        return <StringField {...baseProps} placeholder={fieldDef.placeholder} />
    }
  }

  const renderFieldWrapper = (fieldName: string) => {
    const fieldDef = activeDefinition?.fields?.[fieldName]
    if (!fieldDef) return null

    const isFullWidth = fieldDef.colspan === 2
    return (
      <div key={fieldName} className={isFullWidth ? 'md:col-span-2' : ''}>
        {renderField(fieldName, fieldDef)}
      </div>
    )
  }

  const renderGroup = (group: GroupDefinition, index: number) => {
    const cols = group.columns || 2
    return (
      <div key={group.string || `group-${index}`}>
        {group.string && (
          <>
            <h3 className="text-sm font-medium text-muted-foreground mb-3">{group.string}</h3>
            <Separator className="mb-4" />
          </>
        )}
        <div className={`grid grid-cols-1 ${cols === 2 ? 'md:grid-cols-2' : ''} gap-4 mb-4`}>
          {group.fields.map((fieldName) => renderFieldWrapper(fieldName))}
        </div>
      </div>
    )
  }

  const renderLayout = () => {
    const layout: LayoutDefinition = activeDefinition.layout || { header: [{ columns: 2, fields: Object.keys(activeDefinition.fields || {}) }] }
    const headerGroups = layout.header || []
    const tabs = layout.tabs || []
    const footerGroups = layout.footer || []

    return (
      <>
        {headerGroups.map((group, i) => renderGroup(group, i))}

        {tabs.length > 0 && (
          <Tabs defaultValue={tabs[0]?.name ?? ''} className="w-full">
            <TabsList className="mb-4">
              {tabs.map((tab) => (
                <TabsTrigger key={tab.name} value={tab.name}>{tab.name}</TabsTrigger>
              ))}
            </TabsList>
            {tabs.map((tab) => (
              <TabsContent key={tab.name} value={tab.name}>
                {tab.groups.map((group, i) => renderGroup(group, i))}
              </TabsContent>
            ))}
          </Tabs>
        )}

        {footerGroups.map((group, i) => renderGroup(group, i))}
      </>
    )
  }

  // ── Display values ────────────────────────────────────────────────────

  const firstName = formData.firstname || formData.firstName || ''
  const lastName = formData.lastname || formData.lastName || ''
  const initials = `${(firstName || 'A').charAt(0)}${(lastName || '').charAt(0)}`.toUpperCase()
  const displayName = [firstName, lastName].filter(Boolean).join(' ') || user?.username || 'User'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
        <FormValidationProvider schema={activeDefinition.fields || {}} apiRef={validationApiRef}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            {activeDefinition.name || t('base.shell.my_account')}
          </DialogTitle>
          <DialogDescription>{t('base.shell.profile_desc')}</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Avatar & Display Name */}
            <div className="flex items-center gap-4 py-2">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-lg font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div>
                <p className="text-lg font-semibold">{displayName}</p>
                <p className="text-sm text-muted-foreground">@{formData.username || user?.username}</p>
              </div>
            </div>

            <Separator />

            {/* View-driven fields */}
            <div className="py-2">
              {renderLayout()}
            </div>

            <Separator />

            {/* Preferences */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm font-medium">{t('base.pref.theme')}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 me-2" /> : <Moon className="h-4 w-4 me-2" />}
                {theme === 'dark' ? t('base.pref.light_mode') : t('base.pref.dark_mode')}
              </Button>
            </div>

            {/* Developer mode toggle — only members of the `developer`
             *  group see this row; flipping it reveals technical UI
             *  (module manager actions, raw JSON, internal IDs,
             *  version-history detail) across the whole app. */}
            <DevModeToggleRow />

            <Separator />

            {/* Actions */}
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  onOpenChange(false)
                  onLogout()
                }}
              >
                <LogOut className="h-4 w-4 me-2" />
                {t('base.action.logout')}
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 me-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 me-2" />
                )}
                {t('base.action.save_changes')}
              </Button>
            </div>
          </>
        )}
        </FormValidationProvider>
      </DialogContent>
    </Dialog>
  )
}
