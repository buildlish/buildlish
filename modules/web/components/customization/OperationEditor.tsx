/**
 * OperationEditor — the per-operation visual editor used in the
 * CustomizationPanel. Each op type (replace, extend, classOverride, slot,
 * propsOverride, hide, styleVar) renders its own form.
 *
 * All fields are no-code: dropdowns + text inputs. Component keys are
 * auto-completed from ComponentRegistry.inspectAll(). Variants are pulled
 * from VariantLibrary for the chosen key.
 */
import React, { useMemo } from 'react'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { VariantLibrary, listWrapperRecipes } from '@/core/customization'
import type { CustomizationOp, WrapperRecipe } from '@/core/customization'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  Trash2, Replace, Layers, Sparkles, Plus, Edit3, EyeOff, Box,
} from 'lucide-react'

const OP_META: Record<string, { icon: React.ComponentType<any>; label: string; color: string }> = {
  replace:       { icon: Replace,  label: 'Replace',         color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  extend:        { icon: Layers,   label: 'Extend',          color: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  classOverride: { icon: Sparkles, label: 'CSS classes',     color: 'bg-pink-500/10 text-pink-600 border-pink-500/20' },
  slot:          { icon: Plus,     label: 'Inject slot',     color: 'bg-green-500/10 text-green-600 border-green-500/20' },
  propsOverride: { icon: Edit3,    label: 'Props',           color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  hide:          { icon: EyeOff,   label: 'Hide',            color: 'bg-red-500/10 text-red-600 border-red-500/20' },
  styleVar:      { icon: Box,      label: 'CSS variables',   color: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
}

interface OperationEditorProps {
  op: CustomizationOp
  onChange: (next: CustomizationOp) => void
  onRemove: () => void
}

export function OperationEditor({ op, onChange, onRemove }: OperationEditorProps) {
  const meta = OP_META[op.op] || OP_META.replace!
  const Icon = meta.icon

  return (
    <div className={`rounded-md border bg-card p-3 space-y-3 ${meta.color}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5" />
          <span className="text-xs font-semibold uppercase tracking-wide">{meta.label}</span>
        </div>
        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={onRemove}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {op.op === 'replace' &&       <ReplaceForm       op={op} onChange={onChange} />}
      {op.op === 'extend' &&        <ExtendForm        op={op} onChange={onChange} />}
      {op.op === 'classOverride' && <ClassOverrideForm op={op} onChange={onChange} />}
      {op.op === 'slot' &&          <SlotForm          op={op} onChange={onChange} />}
      {op.op === 'propsOverride' && <PropsOverrideForm op={op} onChange={onChange} />}
      {op.op === 'hide' &&          <HideForm          op={op} onChange={onChange} />}
      {op.op === 'styleVar' &&      <StyleVarForm      op={op} onChange={onChange} />}
    </div>
  )
}

// ─── shared field components ──────────────────────────────

function ComponentKeyField({
  value,
  onChange,
  placeholder = 'view.list',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const keys = useMemo(() =>
    ComponentRegistry.inspectAll()
      .map((e) => e.key.split(':')[0]!)
      .filter((v, i, a) => a.indexOf(v) === i)
      .sort(),
    []
  )
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-medium opacity-80">Component key</label>
      <Input
        list="component-keys-datalist"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-7 text-xs font-mono bg-background"
      />
      <datalist id="component-keys-datalist">
        {keys.map((k) => <option key={k} value={k} />)}
      </datalist>
    </div>
  )
}

function ScopeField({
  value,
  onChange,
}: {
  value: string | undefined
  onChange: (v: string | undefined) => void
}) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-medium opacity-80">Scope (model, optional)</label>
      <Input
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        placeholder="e.g. crm_leads"
        className="h-7 text-xs font-mono bg-background"
      />
    </div>
  )
}

function VariantField({
  componentKey,
  value,
  onChange,
}: {
  componentKey: string
  value: string
  onChange: (v: string) => void
}) {
  const variants = VariantLibrary.listForKey(componentKey)
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-medium opacity-80">
        Variant {variants.length > 0 && <span className="opacity-60">({variants.length} available)</span>}
      </label>
      {variants.length > 0 ? (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="h-7 text-xs bg-background">
            <SelectValue placeholder="Pick a variant" />
          </SelectTrigger>
          <SelectContent>
            {variants.map((v) => (
              <SelectItem key={v.id} value={v.id} className="text-xs">
                <div>
                  <div className="font-medium">{v.name}</div>
                  <div className="text-[11px] text-muted-foreground">{v.description}</div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="text-[11px] text-muted-foreground italic px-2 py-1.5 rounded border border-dashed bg-background">
          No variants registered for this component. Use a custom component or register one.
        </div>
      )}
    </div>
  )
}

// ─── replace ───────────────────────────────────────────────

function ReplaceForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  return (
    <div className="space-y-2">
      <ComponentKeyField value={op.key} onChange={(key) => onChange({ ...op, key })} />
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />
      <VariantField
        componentKey={op.key}
        value={op.variant}
        onChange={(variant) => onChange({ ...op, variant })}
      />
    </div>
  )
}

// ─── extend ────────────────────────────────────────────────

function ExtendForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  const recipes = listWrapperRecipes()
  const wrapperType = op.wrapper?.type || 'banner'

  const updateWrapper = (patch: Partial<WrapperRecipe>) => {
    onChange({ ...op, wrapper: { ...op.wrapper, ...patch } })
  }

  return (
    <div className="space-y-2">
      <ComponentKeyField value={op.key} onChange={(key) => onChange({ ...op, key })} />
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />

      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">Wrapper type</label>
        <Select
          value={wrapperType}
          onValueChange={(type) => onChange({ ...op, wrapper: defaultWrapper(type) })}
        >
          <SelectTrigger className="h-7 text-xs bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {recipes.map((r) => (
              <SelectItem key={r} value={r} className="text-xs">
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Wrapper-specific fields */}
      {wrapperType === 'banner' && (
        <div className="space-y-2">
          <div className="space-y-1">
            <label className="text-[11px] font-medium opacity-80">Message</label>
            <Input
              value={op.wrapper?.message || ''}
              onChange={(e) => updateWrapper({ message: e.target.value } as any)}
              className="h-7 text-xs bg-background"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium opacity-80">Variant</label>
              <Select
                value={op.wrapper?.variant || 'info'}
                onValueChange={(v) => updateWrapper({ variant: v } as any)}
              >
                <SelectTrigger className="h-7 text-xs bg-background"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['info', 'success', 'warning', 'destructive'].map((v) => (
                    <SelectItem key={v} value={v} className="text-xs">{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium opacity-80">Position</label>
              <Select
                value={op.wrapper?.position || 'top'}
                onValueChange={(v) => updateWrapper({ position: v } as any)}
              >
                <SelectTrigger className="h-7 text-xs bg-background"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="top" className="text-xs">Top</SelectItem>
                  <SelectItem value="bottom" className="text-xs">Bottom</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}

      {wrapperType === 'tooltip' && (
        <div className="space-y-1">
          <label className="text-[11px] font-medium opacity-80">Tooltip text</label>
          <Input
            value={op.wrapper?.text || ''}
            onChange={(e) => updateWrapper({ text: e.target.value } as any)}
            className="h-7 text-xs bg-background"
          />
        </div>
      )}

      {wrapperType === 'badge' && (
        <div className="space-y-1">
          <label className="text-[11px] font-medium opacity-80">Badge label</label>
          <Input
            value={op.wrapper?.label || ''}
            onChange={(e) => updateWrapper({ label: e.target.value } as any)}
            className="h-7 text-xs bg-background"
          />
        </div>
      )}

      {wrapperType === 'card' && (
        <div className="space-y-2">
          <Input
            placeholder="Card title (optional)"
            value={op.wrapper?.title || ''}
            onChange={(e) => updateWrapper({ title: e.target.value } as any)}
            className="h-7 text-xs bg-background"
          />
          <Input
            placeholder="Card description (optional)"
            value={op.wrapper?.description || ''}
            onChange={(e) => updateWrapper({ description: e.target.value } as any)}
            className="h-7 text-xs bg-background"
          />
        </div>
      )}

      {wrapperType === 'padding' && (
        <Input
          placeholder="e.g. 1rem"
          value={op.wrapper?.value || ''}
          onChange={(e) => updateWrapper({ value: e.target.value } as any)}
          className="h-7 text-xs bg-background"
        />
      )}

      {wrapperType === 'conditional' && (
        <div className="space-y-1">
          <label className="text-[11px] font-medium opacity-80">When (JS expression, has access to props)</label>
          <Input
            placeholder="props.userRole === 'admin'"
            value={op.wrapper?.when || ''}
            onChange={(e) => updateWrapper({ when: e.target.value } as any)}
            className="h-7 text-xs font-mono bg-background"
          />
        </div>
      )}
    </div>
  )
}

function defaultWrapper(type: string): WrapperRecipe {
  switch (type) {
    case 'banner':      return { type: 'banner', message: 'Heads up', variant: 'info', position: 'top' }
    case 'tooltip':     return { type: 'tooltip', text: 'More info', side: 'top' }
    case 'badge':       return { type: 'badge', label: 'New', variant: 'default' }
    case 'card':        return { type: 'card' }
    case 'padding':     return { type: 'padding', value: '1rem' }
    case 'conditional': return { type: 'conditional', when: 'true' }
    case 'wrapElement': return { type: 'wrapElement', tag: 'div' }
    default:            return { type: 'custom', wrapperId: type } as any
  }
}

// ─── classOverride ─────────────────────────────────────────

function ClassOverrideForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  return (
    <div className="space-y-2">
      <ComponentKeyField value={op.key} onChange={(key) => onChange({ ...op, key })} />
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />

      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">Sub-selector (optional)</label>
        <Input
          value={op.selector || ''}
          onChange={(e) => onChange({ ...op, selector: e.target.value || undefined })}
          placeholder="e.g. button.btn-primary"
          className="h-7 text-xs font-mono bg-background"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">Mode</label>
        <Select value={op.mode} onValueChange={(mode) => onChange({ ...op, mode })}>
          <SelectTrigger className="h-7 text-xs bg-background"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="add" className="text-xs">Add (append classes)</SelectItem>
            <SelectItem value="remove" className="text-xs">Remove (strip classes)</SelectItem>
            <SelectItem value="replace" className="text-xs">Replace (set all classes)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">Tailwind classes</label>
        <Textarea
          value={op.classes}
          onChange={(e) => onChange({ ...op, classes: e.target.value })}
          placeholder="bg-red-500 text-white px-4 py-2 rounded-lg"
          className="text-xs font-mono bg-background min-h-[60px]"
        />
      </div>
    </div>
  )
}

// ─── slot ──────────────────────────────────────────────────

function SlotForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  const slotKeys = useMemo(() =>
    ComponentRegistry.inspectAll()
      .filter((e) => e.slotEntries.length > 0)
      .map((e) => e.key.split(':')[0]!)
      .filter((v, i, a) => a.indexOf(v) === i)
      .sort(),
    []
  )

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">Slot name</label>
        <Input
          list="slot-names-datalist"
          value={op.slotName}
          onChange={(e) => onChange({ ...op, slotName: e.target.value })}
          placeholder="slot.form.actions"
          className="h-7 text-xs font-mono bg-background"
        />
        <datalist id="slot-names-datalist">
          {slotKeys.map((k) => <option key={k} value={k} />)}
        </datalist>
      </div>
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />
      <VariantField
        componentKey={op.slotName}
        value={op.variant}
        onChange={(variant) => onChange({ ...op, variant })}
      />
    </div>
  )
}

// ─── propsOverride ─────────────────────────────────────────

function PropsOverrideForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  const [text, setText] = React.useState(JSON.stringify(op.props || {}, null, 2))
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    try {
      const parsed = JSON.parse(text)
      setError(null)
      if (JSON.stringify(parsed) !== JSON.stringify(op.props)) {
        onChange({ ...op, props: parsed })
      }
    } catch (e: any) {
      setError(e.message)
    }
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-2">
      <ComponentKeyField value={op.key} onChange={(key) => onChange({ ...op, key })} />
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />
      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">Props (JSON)</label>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="text-xs font-mono bg-background min-h-[90px]"
        />
        {error && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    </div>
  )
}

// ─── hide ──────────────────────────────────────────────────

function HideForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  return (
    <div className="space-y-2">
      <ComponentKeyField value={op.key} onChange={(key) => onChange({ ...op, key })} />
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />
      <Badge variant="outline" className="text-[10px]">Hidden for matching scope</Badge>
    </div>
  )
}

// ─── styleVar ──────────────────────────────────────────────

function StyleVarForm({ op, onChange }: { op: any; onChange: (next: any) => void }) {
  const [text, setText] = React.useState(JSON.stringify(op.vars || {}, null, 2))
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    try {
      const parsed = JSON.parse(text)
      setError(null)
      if (JSON.stringify(parsed) !== JSON.stringify(op.vars)) {
        onChange({ ...op, vars: parsed })
      }
    } catch (e: any) {
      setError(e.message)
    }
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-2">
      <ScopeField value={op.scope} onChange={(scope) => onChange({ ...op, scope })} />
      <div className="space-y-1">
        <label className="text-[11px] font-medium opacity-80">
          CSS variable overrides (JSON, without -- prefix)
        </label>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='{"primary": "220 90% 55%", "radius": "0.75rem"}'
          className="text-xs font-mono bg-background min-h-[90px]"
        />
        {error && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    </div>
  )
}
