import React from 'react'
import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

/**
 * Placeholder renderer used for view types whose dedicated React
 * component hasn't been built yet (timeline, board, whiteboard,
 * mindmap, roadmap, workload, box, embed, doc, heatmap, funnel,
 * org_chart, chat, thread, inbox, hierarchy, stream, table).
 *
 * Auto-views and validators ALLOW these types, so menus and the view
 * picker can already reference them. This fallback shows a friendly
 * message + opens the list view in the meantime, so the app never
 * crashes when a user clicks an unsupported view.
 *
 * The "Switch to List" button changes the active view type to one we
 * always have (list). Module authors can override this by registering
 * a real `view.<type>` component for any of the placeholder keys.
 */
interface Props {
  definition?: any
  token?: string
  onSwitchView?: (type: string) => void
}

export const UnsupportedView: React.FC<Props> = ({ definition, onSwitchView }) => {
  const type = definition?.type || 'unknown'
  const label = type
    .split('_')
    .map((s: string) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ')

  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 p-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-blue-100 dark:from-violet-900/30 dark:to-blue-900/30 flex items-center justify-center">
        <Sparkles className="h-7 w-7 text-violet-600 dark:text-violet-400" />
      </div>
      <div className="space-y-1">
        <div className="text-lg font-semibold flex items-center gap-2 justify-center">
          {label} view
          <Badge variant="secondary" className="text-[10px] uppercase">coming soon</Badge>
        </div>
        <p className="text-sm text-muted-foreground max-w-md">
          The <span className="font-mono text-foreground">{type}</span> renderer is on the roadmap.
          The view is already auto-generated from the model schema — the data is ready,
          we just need to ship the React component.
        </p>
      </div>
      {onSwitchView && (
        <Button variant="outline" size="sm" onClick={() => onSwitchView('list')}>
          Open as list view
        </Button>
      )}
    </div>
  )
}
