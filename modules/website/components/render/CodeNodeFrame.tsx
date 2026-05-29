import { WebCodeComponent } from '@/models/WebCodeComponent.model'
import { CodeCompiler } from '@/services/CodeCompiler'

interface CodeNodeFrameProps {
  nodeId: string
  codeComponentId: string
  props: Record<string, unknown>
  name?: string
}

/**
 * Server-renders a sandboxed iframe that executes a compiled WebCodeComponent
 * with the supplied props. Triggers an on-demand recompile when the cached
 * compiledJs is stale or missing.
 */
export async function CodeNodeFrame({ nodeId, codeComponentId, props, name }: CodeNodeFrameProps) {
  let row: any = await WebCodeComponent.findById(codeComponentId).catch(() => null)
  if (!row) return <FrameError nodeId={nodeId}>Code component not found</FrameError>

  if (!row.compiledJs || row.status !== 'compiled') {
    const result = await CodeCompiler.compile(codeComponentId)
    if (!result.ok) return <FrameError nodeId={nodeId}>{result.error ?? 'Compile failed'}</FrameError>
    row = await WebCodeComponent.findById(codeComponentId)
  }

  const html = CodeCompiler.iframeHtml(name ?? row.name ?? 'Component', row.compiledJs ?? '', props)
  return (
    <iframe
      data-wn={nodeId}
      data-code-component={codeComponentId}
      sandbox="allow-scripts"
      srcDoc={html}
      style={{ width: '100%', border: 'none' }}
    />
  )
}

function FrameError({ nodeId, children }: { nodeId: string; children: React.ReactNode }) {
  return (
    <pre
      data-wn={nodeId}
      style={{
        padding: 12,
        margin: 0,
        border: '1px solid #fecaca',
        background: '#fef2f2',
        color: '#b91c1c',
        borderRadius: 8,
        fontSize: 12,
        whiteSpace: 'pre-wrap',
      }}
    >
      ⟨code error⟩ {children}
    </pre>
  )
}
