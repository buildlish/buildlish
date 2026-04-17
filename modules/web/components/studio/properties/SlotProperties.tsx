import React from 'react'
import { PropGroup } from '../primitives'

interface SlotPropertiesProps {
  slotKey?: string
}

export function SlotProperties({ slotKey }: SlotPropertiesProps) {
  return (
    <PropGroup title="Slot Injection Point">
      <div className="text-xs text-muted-foreground space-y-2">
        <div className="font-mono bg-muted/50 rounded px-2 py-1">{slotKey}</div>
        <p>Use the <strong>Add Widget</strong> tool to inject content here, or register a component override from a module.</p>
      </div>
    </PropGroup>
  )
}
