import React from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PropGroup, PropRow, PropSwitch } from '../primitives'
import { WIDGET_OPTIONS } from '../lib/constants'
import type { StudioSelection, StudioChange } from '@/stores/studio'

interface FieldPropertiesProps {
  config: Record<string, any>
  selection: StudioSelection
  onFieldChange: (field: string | undefined, changes: Record<string, any>) => void
}

export function FieldProperties({ config, selection, onFieldChange }: FieldPropertiesProps) {
  const f = selection.fieldName
  return (
    <>
      <PropGroup title="Display">
        <PropRow label="Label">
          <Input className="h-7 text-xs" value={config.string || config.label || f || ''} onChange={e => onFieldChange(f, { string: e.target.value })} />
        </PropRow>
        <PropRow label="Placeholder">
          <Input className="h-7 text-xs" value={config.placeholder || ''} placeholder="Enter placeholder..." onChange={e => onFieldChange(f, { placeholder: e.target.value })} />
        </PropRow>
        <PropRow label="Help Text">
          <Input className="h-7 text-xs" value={config.help || ''} placeholder="Help tooltip..." onChange={e => onFieldChange(f, { help: e.target.value })} />
        </PropRow>
      </PropGroup>

      <PropGroup title="Behavior">
        <PropSwitch label="Required" checked={config.required || false} onChange={v => onFieldChange(f, { required: v })} />
        <PropSwitch label="Read Only" checked={config.readonly || false} onChange={v => onFieldChange(f, { readonly: v })} />
        <PropSwitch label="Hidden" checked={config.invisible || false} onChange={v => onFieldChange(f, { invisible: v })} />
      </PropGroup>

      <PropGroup title="Widget">
        <Select value={config.widget || 'default'} onValueChange={v => onFieldChange(f, { widget: v === 'default' ? undefined : v })}>
          <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {WIDGET_OPTIONS.map(o => <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </PropGroup>
    </>
  )
}
