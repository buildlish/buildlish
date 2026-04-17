import React from 'react'
import { PropGroup, PropSwitch } from '../primitives'
import type { StudioChange } from '@/stores/studio'

interface ViewPropertiesProps {
  config: Record<string, any>
  viewId?: string
  addChange: (change: StudioChange) => void
}

export function ViewProperties({ config, viewId, addChange }: ViewPropertiesProps) {
  const set = (changes: Record<string, any>) => addChange({ type: 'view', target: viewId || '', operation: { op: 'set_view_prop', changes } })
  return (
    <PropGroup title="View Settings">
      <PropSwitch label="Searchable" checked={config.search !== false} onChange={v => set({ search: v })} />
      <PropSwitch label="Creatable" checked={config.create !== false} onChange={v => set({ create: v })} />
      <PropSwitch label="Editable" checked={config.edit !== false} onChange={v => set({ edit: v })} />
      <PropSwitch label="Deletable" checked={config.delete !== false} onChange={v => set({ delete: v })} />
    </PropGroup>
  )
}
