import { useErrorStore, type CapturedError } from '@/stores/errors'

/**
 * Install global error listeners exactly once. Safe to call multiple
 * times — subsequent calls are no-ops. Hook order:
 *
 *   1. window.onerror               (uncaught script errors)
 *   2. window.onunhandledrejection  (rejected promises with no catch)
 *   3. console.error                (manual error logs)
 *   4. window.fetch                 (4xx / 5xx / transport)
 *   5. /api/dev/errors/stream       (server-side errors via SSE — dev only)
 */
let installed = false

export function installErrorCapture(options: { devServerErrors?: boolean; getAuthToken?: () => string | null } = {}): void {
  if (installed || typeof window === 'undefined') return
  installed = true

  const add = (e: Omit<CapturedError, 'id' | 'timestamp'>) => useErrorStore.getState().add(e)

  // 1) Uncaught script errors
  window.addEventListener('error', (event) => {
    // Ignore resource-load errors (img/script 404) — they have no `.error`
    if (!event.error && !event.message) return
    add({
      kind: 'uncaught',
      message: event.error?.message || event.message || 'Uncaught error',
      stack: event.error?.stack,
      source: {
        file: event.filename,
        line: event.lineno,
        column: event.colno,
      },
    })
  })

  // 2) Unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const reason = (event as PromiseRejectionEvent).reason
    const message = reason?.message || (typeof reason === 'string' ? reason : 'Unhandled promise rejection')
    add({
      kind: 'promise',
      message,
      stack: reason?.stack,
      extra: typeof reason === 'object' && reason && !reason.message ? { reason } : undefined,
    })
  })

  // 3) console.error pass-through
  const origConsoleError = console.error.bind(console)
  console.error = (...args: any[]) => {
    try {
      // First arg often the error or message
      const first = args[0]
      const message = first instanceof Error
        ? first.message
        : typeof first === 'string'
          ? formatConsoleArgs(args)
          : safeStringify(first)

      // Suppress React's boilerplate "The above error occurred in X" follow-ups —
      // the actual error already came through ErrorBoundary.componentDidCatch.
      // Suppress validation/HMR/cancellation noise that isn't actionable.
      if (shouldSuppressConsoleNoise(message, first)) {
        origConsoleError(...args)
        return
      }

      const stack = first instanceof Error ? first.stack : new Error().stack
      add({
        kind: 'console',
        message: message || 'console.error',
        stack,
        extra: args.length > 1 ? { args: args.map(safeForJSON) } : undefined,
      })
    } catch {
      // Never let our capture break the original log.
    }
    origConsoleError(...args)
  }

  // 4) fetch wrap — capture 4xx/5xx and transport errors
  const origFetch = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const method = (init?.method || 'GET').toUpperCase()
    const url = typeof input === 'string' ? input : (input as Request).url
    try {
      const res = await origFetch(input as any, init)
      if (!res.ok) {
        // Only capture errors for our own API surface to keep the feed signal-rich.
        if (isAppUrl(url)) {
          let bodyPreview: any
          try {
            const cloned = res.clone()
            const text = await cloned.text()
            try { bodyPreview = JSON.parse(text) } catch { bodyPreview = text.slice(0, 1000) }
          } catch {}

          // If the backend returned a structured error envelope, treat as 'api'.
          const apiEnvelope = bodyPreview && typeof bodyPreview === 'object' && bodyPreview.success === false
          add({
            kind: apiEnvelope ? 'api' : 'network',
            message: apiEnvelope
              ? (bodyPreview.error?.message || bodyPreview.error || `${res.status} ${res.statusText}`)
              : `${method} ${stripOrigin(url)} → ${res.status} ${res.statusText}`,
            request: { method, url: stripOrigin(url) },
            response: {
              status: res.status,
              headers: headersToObject(res.headers),
              body: bodyPreview,
            },
          })
        }
      }
      return res
    } catch (err: any) {
      // AbortError is almost always intentional (component unmount /
      // React StrictMode double-invoke / TanStack Query cancellation /
      // user-initiated cancellation), not a real failure. Filter
      // aggressively: name, code, message-text, AND signal state.
      const isAbort = err?.name === 'AbortError'
        || err?.code === 'ABORT_ERR'
        || err?.code === 20  // DOMException ABORT_ERR
        || /abort/i.test(err?.message || '')
        || (init?.signal as any)?.aborted
      if (!isAbort && isAppUrl(url)) {
        add({
          kind: 'network',
          message: `${method} ${stripOrigin(url)} — ${err?.message || 'network error'}`,
          stack: err?.stack,
          request: { method, url: stripOrigin(url) },
        })
      }
      throw err
    }
  }

  // 5) Backend error stream (dev only — gated by caller)
  if (options.devServerErrors) {
    connectServerErrorStream(options.getAuthToken)
  }
}

function connectServerErrorStream(getAuthToken?: () => string | null) {
  let es: EventSource | null = null
  let attempts = 0

  const open = () => {
    const token = getAuthToken?.()
    if (!token) {
      // Try again once a token is available.
      setTimeout(open, 3000)
      return
    }
    try {
      es = new EventSource(`/api/dev/errors/stream?token=${encodeURIComponent(token)}`)
    } catch {
      return
    }
    es.onopen = () => { attempts = 0 }
    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data)
        useErrorStore.getState().add({
          kind: 'server',
          message: data.message || 'Server error',
          stack: data.stack,
          source: data.source,
          sql: data.sql,
          request: data.request,
          extra: data.extra,
        })
      } catch {}
    }
    es.onerror = () => {
      es?.close()
      es = null
      // Exponential backoff, capped at 30s
      attempts += 1
      const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempts, 5))
      setTimeout(open, delay)
    }
  }
  open()
}

// ─── Helpers ──────────────────────────────────────────────────────────

/**
 * Drop console.error calls that aren't actionable signal:
 *   - React's "The above error occurred in <X>" follow-up — the original
 *     error already came through componentDidCatch.
 *   - AbortError messages (StrictMode / TanStack Query cancellations).
 *   - HMR runtime chatter.
 */
function shouldSuppressConsoleNoise(message: string, first: any): boolean {
  if (!message) return false
  // Boilerplate that follows a React render error
  if (/^The above error occurred in/i.test(message)) return true
  if (/will try to recreate this component tree/i.test(message)) return true
  // Abort noise
  if (/^AbortError/i.test(message)) return true
  if (/signal is aborted/i.test(message)) return true
  // React's own error-instance log after the boundary fires
  if (first && typeof first === 'object' && first.name === 'NotFoundError'
      && /Failed to execute '(removeChild|insertBefore)' on 'Node'/i.test(first.message || '')) {
    return true
  }
  return false
}

function isAppUrl(url: string): boolean {
  // Same-origin or relative path
  if (url.startsWith('/')) return true
  try {
    return new URL(url, window.location.origin).origin === window.location.origin
  } catch {
    return false
  }
}

function stripOrigin(url: string): string {
  try {
    const u = new URL(url, window.location.origin)
    return u.pathname + u.search
  } catch {
    return url
  }
}

function headersToObject(h: Headers): Record<string, string> {
  const out: Record<string, string> = {}
  h.forEach((v, k) => { out[k] = v })
  return out
}

function formatConsoleArgs(args: any[]): string {
  if (typeof args[0] === 'string' && args[0].includes('%s')) {
    let i = 1
    return args[0].replace(/%[sdifoO]/g, () => safeStringify(args[i++]))
  }
  return args.map(safeStringify).join(' ')
}

function safeStringify(v: any): string {
  if (v === null || v === undefined) return String(v)
  if (typeof v === 'string') return v
  if (typeof v === 'object') {
    try { return JSON.stringify(v) } catch { return String(v) }
  }
  return String(v)
}

function safeForJSON(v: any): any {
  if (v instanceof Error) return { name: v.name, message: v.message, stack: v.stack }
  if (typeof v === 'function') return `[function ${v.name || 'anonymous'}]`
  try {
    JSON.stringify(v)
    return v
  } catch {
    return String(v)
  }
}
