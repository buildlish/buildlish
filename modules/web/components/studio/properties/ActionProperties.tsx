import React from 'react'
import { Input } from '@/components/ui/input'
import { PropGroup, PropRow, PropSwitch } from '../primitives'

interface ActionPropertiesProps {
  config: Record<string, any>
  onEditText: (text: string) => void
  onSetAttribute: (attr: string, value: any) => void
}

export function ActionProperties({ config, onEditText, onSetAttribute }: ActionPropertiesProps) {
  return (
    <PropGroup title="Button / Link">
      <PropRow label="Text">
        <Input className="h-7 text-xs" value={config.text || ''} onChange={e => onEditText(e.target.value)} />
      </PropRow>
      <PropSwitch label="Disabled" checked={config.disabled || false} onChange={v => onSetAttribute('disabled', v)} />
      {config.href && (
        <PropRow label="URL">
          <Input className="h-7 text-xs" value={config.href} onChange={e => onSetAttribute('href', e.target.value)} />
        </PropRow>
      )}
    </PropGroup>
  )
}
