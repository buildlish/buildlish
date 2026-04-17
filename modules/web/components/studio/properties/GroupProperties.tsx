import React from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PropGroup, PropRow } from '../primitives'
import type { StudioChange } from '@/stores/studio'

interface GroupPropertiesProps {
  config: Record<string, any>
  elementId: string
  viewId?: string
  addChange: (change: StudioChange) => void
}

export function GroupProperties({ config, elementId, viewId, addChange }: GroupPropertiesProps) {
  return (
    <PropGroup title="Group">
      <PropRow label="Title">
        <Input className="h-7 text-xs" value={config.string || ''} onChange={e => addChange({ type: 'view', target: viewId || '', operation: { op: 'modify_group', groupId: elementId, changes: { string: e.target.value } } })} />
      </PropRow>
      <PropRow label="Columns">
        <Select value={String(config.columns || 2)} onValueChange={v => addChange({ type: 'view', target: viewId || '', operation: { op: 'modify_group', groupId: elementId, changes: { columns: parseInt(v) } } })}>
          <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="1" className="text-xs">1 Column</SelectItem>
            <SelectItem value="2" className="text-xs">2 Columns</SelectItem>
            <SelectItem value="3" className="text-xs">3 Columns</SelectItem>
          </SelectContent>
        </Select>
      </PropRow>
    </PropGroup>
  )
}
