import React from 'react'
import { Input } from '@/components/ui/input'
import { PropGroup, PropRow, PropSwitch } from '../primitives'

interface ElementPropertiesProps {
  config: Record<string, any>
  onEditText: (text: string) => void
  onSetAttribute: (attr: string, value: any) => void
}

export function ElementProperties({ config, onEditText, onSetAttribute }: ElementPropertiesProps) {
  return (
    <>
      {config.text && (
        <PropGroup title="Content">
          <PropRow label="Text">
            <Input className="h-7 text-xs" value={config.text} onChange={e => onEditText(e.target.value)} />
          </PropRow>
        </PropGroup>
      )}
      {config.tag === 'input' && (
        <PropGroup title="Input">
          <PropRow label="Placeholder">
            <Input className="h-7 text-xs" value={config.placeholder || ''} onChange={e => onSetAttribute('placeholder', e.target.value)} />
          </PropRow>
          <PropSwitch label="Required" checked={config.required || false} onChange={v => onSetAttribute('required', v)} />
          <PropSwitch label="Disabled" checked={config.disabled || false} onChange={v => onSetAttribute('disabled', v)} />
        </PropGroup>
      )}
      {config.tag === 'img' && (
        <PropGroup title="Image">
          <PropRow label="Alt">
            <Input className="h-7 text-xs" value={config.alt || ''} onChange={e => onSetAttribute('alt', e.target.value)} />
          </PropRow>
          <PropRow label="Source">
            <Input className="h-7 text-xs" value={config.src || ''} onChange={e => onSetAttribute('src', e.target.value)} />
          </PropRow>
        </PropGroup>
      )}
    </>
  )
}
