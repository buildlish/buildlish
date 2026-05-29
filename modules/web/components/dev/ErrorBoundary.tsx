import React from 'react'
import { useErrorStore } from '@/stores/errors'

interface State {
  error: Error | null
  errorInfo: React.ErrorInfo | null
}

/**
 * Root error boundary. Records every render error to the global error
 * store so the floating debugger sees it, then shows a recovery UI.
 *
 *   <ErrorBoundary>{children}</ErrorBoundary>
 *
 * Use `boundaryName` when nesting boundaries so the debugger can tell
 * "Login screen failed" vs "Settings panel failed" apart.
 */
interface ErrorBoundaryState extends State {
  copied: boolean
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; boundaryName?: string; fallback?: (err: Error, reset: () => void) => React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null, errorInfo: null, copied: false }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    this.setState({ errorInfo: info })

    // The "removeChild/insertBefore is not a child" family is almost always
    // a single DOM mutation conflict (browser translation extension, Grammarly,
    // etc.) that cascades through every parent component. Surface ONE entry
    // with a helpful hint instead of flooding the panel.
    const isDomCascade = /Failed to execute '(removeChild|insertBefore)' on 'Node'/i.test(error.message)

    useErrorStore.getState().add({
      kind: 'render',
      message: isDomCascade
        ? `${error.message}  —  likely cause: a browser extension (Google Translate / Grammarly / etc.) is mutating the DOM. Disable extensions on this site, or add translate="no" to <html>.`
        : error.message,
      stack: error.stack,
      componentStack: info.componentStack || undefined,
      source: extractSource(error.stack),
      extra: this.props.boundaryName ? { boundary: this.props.boundaryName } : undefined,
    })
  }

  reset = () => this.setState({ error: null, errorInfo: null, copied: false })

  copyError = async () => {
    const err = this.state.error
    if (!err) return
    // Bundle message + stack + (boundary + component stack) so the
    // pasted block has everything the user / a teammate / Claude needs
    // to diagnose without a round-trip.
    const payload = [
      this.props.boundaryName ? `Boundary: ${this.props.boundaryName}` : null,
      `Error: ${err.message}`,
      err.stack ? `\nStack:\n${err.stack}` : null,
      this.state.errorInfo?.componentStack
        ? `\nComponent stack:${this.state.errorInfo.componentStack}`
        : null,
      `\nURL: ${typeof window !== 'undefined' ? window.location.href : ''}`,
      `User agent: ${typeof navigator !== 'undefined' ? navigator.userAgent : ''}`,
    ].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(payload)
      this.setState({ copied: true })
      setTimeout(() => this.setState({ copied: false }), 1800)
    } catch {
      // Clipboard API blocked (insecure context, permissions). Fall
      // back to a hidden textarea + execCommand for older browsers.
      const ta = document.createElement('textarea')
      ta.value = payload
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy') } catch {}
      document.body.removeChild(ta)
      this.setState({ copied: true })
      setTimeout(() => this.setState({ copied: false }), 1800)
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.fallback) return this.props.fallback(this.state.error, this.reset)

    return (
      <div className="h-screen flex flex-col items-center justify-center bg-background gap-3 p-8">
        <div className="text-3xl font-semibold">Something went wrong</div>
        <pre className="text-xs text-muted-foreground max-w-2xl w-full overflow-auto bg-muted p-4 rounded font-mono whitespace-pre-wrap">
          {this.state.error.message}
          {this.state.error.stack && '\n\n' + this.state.error.stack}
        </pre>
        <div className="flex gap-2 flex-wrap justify-center">
          <button
            className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <button
            className="px-4 py-2 border rounded text-sm"
            onClick={this.reset}
          >
            Try again
          </button>
          <button
            className="px-4 py-2 border rounded text-sm transition-colors"
            onClick={this.copyError}
            aria-label="Copy error details to clipboard"
          >
            {this.state.copied ? '✓ Copied' : 'Copy error'}
          </button>
          <button
            className="px-4 py-2 border rounded text-sm"
            onClick={() => useErrorStore.getState().setPanelOpen(true)}
          >
            Open debugger
          </button>
        </div>
      </div>
    )
  }
}

function extractSource(stack?: string): { file?: string; line?: number; column?: number } | undefined {
  if (!stack) return undefined
  // Match the first user-code frame:  at fnName (http://.../src/foo.tsx:42:13)
  const lines = stack.split('\n')
  for (const line of lines) {
    const m = line.match(/\((.*?):(\d+):(\d+)\)/) || line.match(/at (.*?):(\d+):(\d+)/)
    if (m) {
      const file = m[1]
      if (file && !file.includes('node_modules/react-dom')) {
        return {
          file: stripOrigin(file),
          line: m[2] ? parseInt(m[2], 10) : undefined,
          column: m[3] ? parseInt(m[3], 10) : undefined,
        }
      }
    }
  }
  return undefined
}

function stripOrigin(url: string): string {
  try {
    const u = new URL(url, window.location.origin)
    return u.pathname + u.search
  } catch {
    return url
  }
}
