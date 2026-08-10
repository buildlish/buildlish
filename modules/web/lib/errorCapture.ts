import { useErrorStore, type CapturedError } from '@/stores/errors'

/**
 * Non-reactive read of the canonical dev-mode flag the user profile
 * dialog toggles (`lib/devMode.tsx` writes/reads localStorage key
 * `buildlish:devMode`). This file runs before React mounts so we can't
 * use the hook; we just peek at the same key.
 */
function isDevModeEnabled(): boolean {
  try { return window.localStorage.getItem('buildlish:devMode') === '1' } catch { return false }
}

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

  // Single funnel for every capture site. When developer mode is OFF,
  // listeners stay armed but errors never reach the store — so the
  // debugger panel is silent for end users AND toggling dev-mode on
  // mid-session immediately starts recording from that point forward.
  const add = (e: Omit<CapturedError, 'id' | 'timestamp'>) => {
    if (!isDevModeEnabled()) return
    useErrorStore.getState().add(e)
  }

  // 1) Uncaught script errors
  window.addEventListener('error', (event) => {
    // Ignore resource-load errors (img/script 404) — they have no `.error`
    if (!event.error && !event.message) return
    const msg = event.error?.message || event.message || ''
    // Benign browser noise we never want surfaced to the user:
    //  - "ResizeObserver loop completed with undelivered notifications"
    //    fires when a ResizeObserver callback mutates layout in a way
    //    that schedules another notify. Radix / shadcn primitives hit
    //    this routinely; it is not an actual error.
    if (/ResizeObserver loop/i.test(msg)) return
    add({
      kind: 'uncaught',
      message: msg || 'Uncaught error',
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
    // AbortError is structural noise during React StrictMode double-mount,
    // TanStack Query observer cleanup, and user-initiated cancellation.
    // The fetch wrap below already filters its own throws; this catches
    // the path where React Query's onCancel rethrows the abort with no
    // upstream `.catch` (commitHookPassiveUnmountEffects → onUnsubscribe
    // → destroy → cancel → AbortError). Same filter as the fetch wrap.
    const isAbort = reason?.name === 'AbortError'
      || reason?.code === 'ABORT_ERR'
      || reason?.code === 20
      || /signal is aborted|aborted without reason/i.test(reason?.message || '')
    if (isAbort) {
      // Prevent the browser's default "Uncaught (in promise)" console log
      // too — same reason as suppressing in the capture feed.
      event.preventDefault?.()
      return
    }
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
  // Endpoints whose 404s during the gateway-boot window are expected
  // and intentionally retried by their callers. Capturing them turns
  // a working retry loop into a noisy red feed during page load.
  const BOOT_RACE_ENDPOINTS = ['/api/registered_models', '/api/menus', '/api/views']
  const bootGraceUntil = Date.now() + 15_000
  // Last-seen non-OK timestamp per (url, status) so we don't capture
  // the same retry attempt 5 times in a row. After 5s of silence we
  // allow a fresh capture for that pair.
  const recentFailures = new Map<string, number>()
  // Token-expired debounce — if the JWT expires mid-session we'd
  // otherwise capture one 401 per concurrent request. One redirect.
  let unauthRedirectTriggered = false
  const triggerUnauthRedirect = () => {
    if (unauthRedirectTriggered) return
    unauthRedirectTriggered = true
    try { localStorage.removeItem('buildlish-token') } catch {}
    try { localStorage.removeItem('buildlish-refresh-token') } catch {}
    const here = window.location.pathname + window.location.search
    // Avoid loops if we're already on the login page.
    if (!/\/login(\b|$)/.test(here)) {
      window.location.href = `/login?next=${encodeURIComponent(here)}`
    }
  }
  window.fetch = async (input, init) => {
    const method = (init?.method || 'GET').toUpperCase()
    const url = typeof input === 'string' ? input : (input as Request).url
    // Callers can opt into "silent" mode via header — used by retry
    // loops that already log on final failure. The header is stripped
    // before the request goes out.
    const silentOn404 = init?.headers && (init.headers as any)['x-silent-on-404'] === '1'
    if (silentOn404 && init?.headers) {
      const h = init.headers as any
      delete h['x-silent-on-404']
    }
    try {
      const res = await origFetch(input as any, init)
      if (!res.ok) {
        // Boot-window suppression: known endpoints + 404 + still in
        // the first 15s = the retry loop is doing its job. Skip capture.
        const isBootRace404 = res.status === 404
          && Date.now() < bootGraceUntil
          && BOOT_RACE_ENDPOINTS.some(p => stripOrigin(url).startsWith(p))
        if (isBootRace404) return res
        if (silentOn404 && res.status === 404) return res

        // Dedupe rapid identical failures (e.g. tight retry loops). Only
        // capture the first hit within a 5s window per (url, status).
        const dedupKey = `${res.status}::${stripOrigin(url)}`
        const lastAt = recentFailures.get(dedupKey)
        if (lastAt && Date.now() - lastAt < 5000) return res
        recentFailures.set(dedupKey, Date.now())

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

          // Token-expired sentinel: backend returns 401 with the
          // {success:false, error:{code:'UNAUTHORIZED'}} envelope.
          // Schedule a redirect to login *after* this turn captures
          // so the user sees the auth flow rather than a broken page.
          if (res.status === 401 && apiEnvelope && bodyPreview?.error?.code === 'UNAUTHORIZED') {
            setTimeout(triggerUnauthRedirect, 50)
          }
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

  // 5) Backend error stream (dev only — gated by caller AND by the
  // developer-mode flag so the EventSource isn't even opened when
  // the user has the debugger turned off).
  if (options.devServerErrors && isDevModeEnabled()) {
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
