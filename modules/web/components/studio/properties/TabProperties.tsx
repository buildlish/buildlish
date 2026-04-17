import React from 'react'
import { Input } from '@/components/ui/input'
import { PropGroup, PropRow } from '../primitives'
import type { StudioChange } from '@/stores/studio'

interface TabPropertiesProps {
  config: Record<string, any>
  elementId: string
  viewId?: string
  addChange: (change: StudioChange) => void
}

export function TabProperties({ config, elementId, viewId, addChange }: TabPropertiesProps) {
  return (
    <PropGroup title="Tab">
      <PropRow label="Name">
        <Input className="h-7 text-xs" value={config.name || ''} onChange={e => addChange({ type: 'view', target: viewId || '', operation: { op: 'modify_tab', tabId: elementId, changes: { name: e.target.value } } })} />
      </PropRow>
    </PropGroup>
  )
}
