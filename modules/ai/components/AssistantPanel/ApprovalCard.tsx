'use client'

import { AlertTriangle, Check, X } from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'
import type { ApprovalBlock } from './protocol'

/**
 * ApprovalCard — the Mosaic-UI approval surface rendered inline in
 * the chat stream when an agent wants to perform a destructive or
 * scoped action. Wide green button to approve, narrower neutral one
 * to reject. Disabled once resolved.
 */
export function ApprovalCard({ block }: { block: ApprovalBlock }) {
  const resolveApproval = useAssistant((s) => s.resolveApproval)
  const isResolved = block.status === 'approved' || block.status === 'rejected'

  const severity = block.severity ?? 'warning'
  const borderColor = severity === 'danger' ? 'border-red-300' : severity === 'warning' ? 'border-amber-300' : 'border-blue-300'
  const bgColor    = severity === 'danger' ? 'bg-red-50'      : severity === 'warning' ? 'bg-amber-50'      : 'bg-blue-50'

  return (
    <div className={`rounded-xl border-2 ${borderColor} ${bgColor} p-3.5 max-w-[88%]`}>
      <div className="flex items-start gap-2.5">
        <AlertTriangle className={`h-4 w-4 flex-shrink-0 mt-0.5 ${severity === 'danger' ? 'text-red-600' : 'text-amber-600'}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{block.title}</p>
          <p className="mt-1 text-xs text-foreground/70 leading-relaxed">{block.body}</p>
          <div className="mt-2 text-[10px] mono text-foreground/55">
            {block.tool}({Object.keys(block.args).join(', ')})
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => resolveApproval(block.id, 'approve')}
          disabled={isResolved}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          {block.status === 'approved' ? 'Approved' : 'Approve'}
        </button>
        <button
          type="button"
          onClick={() => resolveApproval(block.id, 'reject')}
          disabled={isResolved}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md border border-foreground/15 text-foreground/75 text-xs font-medium hover:bg-foreground/[0.04] disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          {block.status === 'rejected' ? 'Rejected' : 'Reject'}
        </button>
      </div>
    </div>
  )
}
