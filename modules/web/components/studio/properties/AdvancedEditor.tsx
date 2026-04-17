import React from 'react'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { InfoRow } from '../primitives'
import type { StudioSelection } from '@/stores/studio'

interface AdvancedEditorProps {
  config: Record<string, any>
  selection: StudioSelection
  applyStyle: (property: string, value: string) => void
}

export function AdvancedEditor({ config, selection, applyStyle }: AdvancedEditorProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label className="text-[10px] text-muted-foreground">Custom CSS</Label>
        <textarea
          placeholder={"property: value;\nproperty: value;"}
          onBlur={e => {
            for (const line of e.target.value.split('\n')) {
              const [prop, ...rest] = line.split(':')
              const val = rest.join(':').replace(';', '').trim()
              if (prop?.trim() && val) applyStyle(prop.trim(), val)
            }
          }}
          className="w-full h-24 rounded-md bg-muted/50 border border-border px-2.5 py-1.5 text-xs font-mono text-foreground resize-none focus:outline-none focus:ring-1 focus:ring-violet-500"
        />
      </div>

      <Separator />

      <div className="space-y-1.5">
        <Label className="text-[10px] text-muted-foreground">Element Info</Label>
        <div className="space-y-1 text-[10px] font-mono bg-muted/30 rounded-md p-2">
          {config.tag && <InfoRow label="tag" value={config.tag} />}
          {config.id && <InfoRow label="id" value={config.id} />}
          {config.role && <InfoRow label="role" value={config.role} />}
          {selection.model && <InfoRow label="model" value={selection.model} />}
          {selection.viewId && <InfoRow label="view" value={selection.viewId} />}
          {selection.viewType && <InfoRow label="type" value={selection.viewType} />}
          {config.className && (
            <div className="text-muted-foreground">
              <span className="text-muted-foreground/60">class: </span>
              <span className="text-foreground/70 break-all">{String(config.className).slice(0, 120)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
