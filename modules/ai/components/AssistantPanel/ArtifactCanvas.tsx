'use client'

import { Copy, Download, RotateCcw } from 'lucide-react'
import type { ArtifactBlock } from './protocol'

/**
 * ArtifactCanvas — the right-hand panel that materialises whatever
 * the agent decided to show: a view, a dashboard, a form, a workflow,
 * a code edit, a report, or arbitrary HTML.
 *
 * Each `kind` gets its own renderer — the panel never falls back to
 * "here's some JSON." If a kind isn't supported yet, the canvas tells
 * the user explicitly which artifact wasn't rendered so the agent's
 * intent is still legible.
 */
export function ArtifactCanvas({ artifact }: { artifact: ArtifactBlock }) {
  return (
    <div className="flex flex-col h-full">
      <Toolbar artifact={artifact} />
      <div className="flex-1 overflow-auto p-5">
        <ArtifactBody artifact={artifact} />
      </div>
    </div>
  )
}

function Toolbar({ artifact }: { artifact: ArtifactBlock }) {
  return (
    <div className="h-11 px-4 border-b border-foreground/10 flex items-center justify-between bg-background/80 backdrop-blur-sm">
      <div className="flex items-center gap-2 min-w-0">
        <KindBadge kind={artifact.kind} />
        <span className="text-sm font-medium tracking-tight truncate">
          {artifact.title ?? artifact.kind}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button className="h-7 w-7 rounded hover:bg-foreground/[0.05] flex items-center justify-center text-foreground/55" aria-label="Reload">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button className="h-7 w-7 rounded hover:bg-foreground/[0.05] flex items-center justify-center text-foreground/55" aria-label="Copy">
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button className="h-7 w-7 rounded hover:bg-foreground/[0.05] flex items-center justify-center text-foreground/55" aria-label="Download">
          <Download className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

function KindBadge({ kind }: { kind: ArtifactBlock['kind'] }) {
  const colors: Record<ArtifactBlock['kind'], string> = {
    view:      '#FF6B5A',
    dashboard: '#FFC93C',
    form:      '#2DD4BF',
    report:    '#818CF8',
    workflow:  '#FF6B5A',
    code:      '#0A0A0A',
    html:      '#818CF8',
  }
  return (
    <span
      className="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded text-white"
      style={{ background: colors[kind] }}
    >
      {kind}
    </span>
  )
}

function ArtifactBody({ artifact }: { artifact: ArtifactBlock }) {
  switch (artifact.kind) {
    case 'view':      return <ViewArtifactView   artifact={artifact} />
    case 'dashboard': return <DashboardView      artifact={artifact} />
    case 'form':      return <FormView           artifact={artifact} />
    case 'report':    return <ReportView         artifact={artifact} />
    case 'workflow':  return <WorkflowView       artifact={artifact} />
    case 'code':      return <CodeView           artifact={artifact} />
    case 'html':      return <HtmlView           artifact={artifact} />
  }
}

// ── Renderer stubs — each is a leaf the host wires to a real renderer.
// For views, the real implementation imports modules/web's RenderView
// and feeds it the agent's payload. Stubs print the intent so the UX
// flow can be tested before the renderers are wired.

function ViewArtifactView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'view' }> }) {
  return (
    <Pending intent={`Render view "${artifact.payload.viewId ?? artifact.payload.model}"`}>
      Wire to <code className="mono">@/components/views/RenderView</code> from <code className="mono">modules/web</code>.
      Pass the payload directly (it's the same shape).
    </Pending>
  )
}

function DashboardView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'dashboard' }> }) {
  return (
    <Pending intent={`Render dashboard with ${artifact.payload.widgets.length} widgets`}>
      Wire to the bento dashboard renderer in <code className="mono">modules/web/components/home</code>.
    </Pending>
  )
}

function FormView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'form' }> }) {
  return (
    <Pending intent={`Render form with ${artifact.payload.fields.length} fields → ${artifact.payload.submitTool}`}>
      Wire to <code className="mono">FormView</code> from <code className="mono">modules/web/components/views/form</code>.
    </Pending>
  )
}

function ReportView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'report' }> }) {
  if (artifact.payload.html) {
    return <div className="rounded-lg border border-foreground/10 bg-background p-4" dangerouslySetInnerHTML={{ __html: artifact.payload.html }} />
  }
  return (
    <Pending intent={`Generate report ${artifact.payload.reportId}`}>
      Wire to <code className="mono">modules/reporting</code>.
    </Pending>
  )
}

function WorkflowView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'workflow' }> }) {
  return (
    <div className="rounded-lg border border-foreground/10 bg-background p-4">
      <h3 className="text-sm font-semibold tracking-tight mb-3">Workflow</h3>
      <div className="space-y-1.5">
        {artifact.payload.nodes.map((n) => (
          <div key={n.id} className="text-[12px] flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full" style={{
              background: n.kind === 'trigger' ? '#FF6B5A' : n.kind === 'action' ? '#2DD4BF' : n.kind === 'branch' ? '#FFC93C' : '#818CF8',
            }} />
            <span className="font-medium">{n.label}</span>
            <span className="text-foreground/40 mono">{n.kind}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function CodeView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'code' }> }) {
  return (
    <div className="rounded-lg border border-foreground/10 bg-background overflow-hidden">
      <div className="px-3 h-8 border-b border-foreground/[0.06] bg-foreground/[0.02] text-[11px] mono text-foreground/65 flex items-center justify-between">
        <span>{artifact.payload.path}</span>
        <span className="text-foreground/45">{artifact.payload.language}</span>
      </div>
      <pre className="p-4 text-[12px] mono leading-relaxed overflow-auto"><code>{artifact.payload.content}</code></pre>
    </div>
  )
}

function HtmlView({ artifact }: { artifact: Extract<ArtifactBlock, { kind: 'html' }> }) {
  if (artifact.payload.sandbox) {
    return (
      <iframe
        srcDoc={artifact.payload.html}
        sandbox="allow-scripts allow-same-origin"
        className="w-full h-full min-h-[400px] rounded-lg border border-foreground/10 bg-background"
      />
    )
  }
  return <div className="rounded-lg border border-foreground/10 bg-background p-4" dangerouslySetInnerHTML={{ __html: artifact.payload.html }} />
}

function Pending({ intent, children }: { intent: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-foreground/15 bg-background p-6">
      <p className="text-sm font-medium text-foreground/85">{intent}</p>
      <p className="mt-2 text-xs text-foreground/55 leading-relaxed">{children}</p>
    </div>
  )
}
