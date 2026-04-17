import { useEffect, useRef, useCallback } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { modelKeys } from './useModelQuery'

// ── Types ──────────────────────────────────────────────────────────────

/** Transport protocol for real-time events. */
type LiveTransport = 'sse' | 'socketio'

/** Controls how incoming events are handled. */
type LiveMode =
  | 'auto'   // Automatically invalidate matching React Query cache entries
  | 'manual' // Forward events to the `onLiveEvent` callback only
  | 'off'    // Disable the subscription entirely

/**
 * Shape of a real-time record change event as received from the
 * `/api/v1/events/stream` SSE endpoint or Socket.IO.
 *
 * The server emits three named SSE events — `record:created`,
 * `record:updated`, and `record:deleted` — each with a JSON payload
 * matching this structure.
 */
export interface LiveEvent {
  /** Discriminator for the kind of mutation. */
  type: 'record:created' | 'record:updated' | 'record:deleted'
  /** The model (table) name that changed, e.g. `"crm_lead"`. */
  model: string
  /** Short-hand action label (`created`, `updated`, `deleted`). */
  action?: string
  /** Record id extracted from the event payload (when available). */
  id?: string
  /** Raw payload — shape depends on the event type. */
  data?: unknown
  /** User who triggered the mutation. */
  userId?: string
  /** ISO-8601 timestamp from the server. */
  timestamp?: string
}

/**
 * Options accepted by {@link useLiveInvalidation}.
 */
export interface UseLiveInvalidationOptions {
  /** JWT token used for authenticating the SSE / Socket.IO connection. */
  token: string

  /**
   * Which models to subscribe to.
   *
   * - `'*'` subscribes to **all** models (default).
   * - An array of model names restricts the subscription.
   *
   * @default '*'
   */
  subscribe?: string | string[]

  /**
   * How incoming events are handled.
   *
   * - `'auto'`   — React Query caches for the affected model (and record) are
   *                 invalidated automatically.
   * - `'manual'` — Events are forwarded to {@link onLiveEvent} without
   *                 automatic cache invalidation.
   * - `'off'`    — No connection is made.
   *
   * @default 'auto'
   */
  mode?: LiveMode

  /**
   * Callback invoked for every incoming event.
   *
   * In `'manual'` mode this is the **only** handler — no automatic
   * invalidation takes place. In `'auto'` mode the callback is still
   * called (if provided) **after** invalidation, which is useful for
   * toast notifications or logging.
   */
  onLiveEvent?: (event: LiveEvent) => void

  /**
   * Which transport layer to use.
   *
   * - `'sse'`      — Server-Sent Events (default, zero dependencies).
   * - `'socketio'` — Socket.IO (`socket.io-client` is dynamically imported
   *                   so it does not bloat the bundle when unused).
   *
   * @default 'sse'
   */
  transport?: LiveTransport

  /**
   * Toggle the hook on or off at runtime.
   *
   * @default true
   */
  enabled?: boolean
}

// ── Helpers ────────────────────────────────────────────────────────────

/** The three CRUD event names we listen to. */
const RECORD_EVENTS = [
  'record:created',
  'record:updated',
  'record:deleted',
] as const

/**
 * Extract the record `id` from the raw SSE payload.
 *
 * The server sends different shapes depending on the action:
 *
 * - **created** — `data` is the full record → `data.id`
 * - **updated** — `data` is `{ old, new }` → `data.new.id`
 * - **deleted** — `data` is `{ id }` → `data.id`
 */
function extractRecordId(type: LiveEvent['type'], data: any): string | undefined {
  if (!data) return undefined

  switch (type) {
    case 'record:created':
      return data.id?.toString()
    case 'record:updated':
      return (data.new?.id ?? data.id)?.toString()
    case 'record:deleted':
      return data.id?.toString()
    default:
      return undefined
  }
}

/**
 * Invalidate React Query caches for a given model (and optionally a
 * specific record).
 */
function invalidateModel(
  queryClient: QueryClient,
  model: string,
  recordId?: string,
): void {
  // Invalidate every query whose key starts with ['model', model].
  // This covers list, detail, and view queries in one shot.
  queryClient.invalidateQueries({ queryKey: modelKeys.all(model) })

  // If we know the exact record, also fire a narrower invalidation so
  // observers with `exact: true` on the detail key are covered.
  if (recordId) {
    queryClient.invalidateQueries({
      queryKey: modelKeys.detail(model, recordId),
    })
  }
}

// ── SSE transport ──────────────────────────────────────────────────────

function connectSSE(
  token: string,
  subscribeParam: string,
  mode: LiveMode,
  queryClient: QueryClient,
  onLiveEvent: ((e: LiveEvent) => void) | undefined,
  eventSourceRef: React.MutableRefObject<EventSource | null>,
): () => void {
  const url =
    `/api/v1/events/stream` +
    `?token=${encodeURIComponent(token)}` +
    `&subscribe=${encodeURIComponent(subscribeParam)}`

  const es = new EventSource(url)
  eventSourceRef.current = es

  /**
   * Build a listener for a specific SSE event name.
   * Parses the JSON payload, optionally invalidates the cache, and
   * forwards to the user callback.
   */
  function makeHandler(eventType: LiveEvent['type']) {
    return (e: MessageEvent) => {
      let parsed: Record<string, unknown>
      try {
        parsed = JSON.parse(e.data)
      } catch {
        return // Ignore malformed payloads
      }

      const recordId = extractRecordId(eventType, parsed.data)

      const event: LiveEvent = {
        type: eventType,
        model: parsed.model as string,
        action: parsed.action as string | undefined,
        id: recordId,
        data: parsed.data,
        userId: parsed.userId as string | undefined,
        timestamp: parsed.timestamp as string | undefined,
      }

      if (mode === 'manual') {
        onLiveEvent?.(event)
        return
      }

      // Auto mode — invalidate cache, then notify callback
      if (event.model) {
        invalidateModel(queryClient, event.model, event.id)
      }
      onLiveEvent?.(event)
    }
  }

  for (const eventName of RECORD_EVENTS) {
    es.addEventListener(eventName, makeHandler(eventName))
  }

  // SSE auto-reconnects on transient errors; nothing extra needed here.
  es.addEventListener('error', () => {})

  return () => {
    es.close()
    eventSourceRef.current = null
  }
}

// ── Socket.IO transport ────────────────────────────────────────────────

function connectSocketIO(
  token: string,
  mode: LiveMode,
  queryClient: QueryClient,
  onLiveEvent: ((e: LiveEvent) => void) | undefined,
  socketRef: React.MutableRefObject<any>,
): () => void {
  let aborted = false

  import('socket.io-client')
    .then(({ io }) => {
      if (aborted) return

      const socket = io('/', {
        path: '/socket.io',
        auth: { token },
        transports: ['websocket', 'polling'],
      })
      socketRef.current = socket

      function handleSocketEvent(
        eventType: LiveEvent['type'],
        raw: Record<string, unknown>,
      ) {
        const recordId = extractRecordId(eventType, raw.data ?? raw)

        const event: LiveEvent = {
          type: eventType,
          model: (raw.model as string) ?? '',
          action: raw.action as string | undefined,
          id: recordId,
          data: raw.data ?? raw,
          userId: raw.userId as string | undefined,
          timestamp: raw.timestamp as string | undefined,
        }

        if (mode === 'manual') {
          onLiveEvent?.(event)
          return
        }

        if (event.model) {
          invalidateModel(queryClient, event.model, event.id)
        }
        onLiveEvent?.(event)
      }

      for (const eventName of RECORD_EVENTS) {
        socket.on(eventName, (data: Record<string, unknown>) =>
          handleSocketEvent(eventName, data),
        )
      }
    })
    .catch(() => {
      // socket.io-client not installed — fail silently
    })

  return () => {
    aborted = true
    if (socketRef.current) {
      socketRef.current.disconnect()
      socketRef.current = null
    }
  }
}

// ── Main hook ──────────────────────────────────────────────────────────

/**
 * Bridge between server-side record mutation events and the React Query
 * cache.
 *
 * Connects to the Buildlish SSE stream (or Socket.IO) and automatically
 * invalidates cached queries when records are created, updated, or
 * deleted — giving every list / detail view near-real-time freshness
 * without manual refetch logic.
 *
 * Inspired by Refine's Live Provider pattern.
 *
 * @example
 * ```tsx
 * // Auto-invalidate all models
 * useLiveInvalidation({ token })
 *
 * // Subscribe to specific models only
 * useLiveInvalidation({ token, subscribe: ['crm_lead', 'crm_stage'] })
 *
 * // Manual mode — show a toast instead of refetching
 * useLiveInvalidation({
 *   token,
 *   mode: 'manual',
 *   onLiveEvent(event) {
 *     toast(`${event.model} was ${event.type.split(':')[1]}`)
 *   },
 * })
 * ```
 */
export function useLiveInvalidation({
  token,
  subscribe = '*',
  mode = 'auto',
  onLiveEvent,
  transport = 'sse',
  enabled = true,
}: UseLiveInvalidationOptions): void {
  const queryClient = useQueryClient()
  const eventSourceRef = useRef<EventSource | null>(null)
  const socketRef = useRef<any>(null)

  // Stabilise the callback reference so the effect doesn't re-run on
  // every render when the caller passes an inline function.
  const onLiveEventRef = useRef(onLiveEvent)
  onLiveEventRef.current = onLiveEvent

  const stableOnLiveEvent = useCallback(
    (event: LiveEvent) => onLiveEventRef.current?.(event),
    [],
  )

  // Serialise the subscription list so it can be a dependency without
  // causing infinite re-renders when an inline array is passed.
  const subscribeKey = Array.isArray(subscribe) ? subscribe.sort().join(',') : subscribe

  useEffect(() => {
    if (!enabled || mode === 'off' || !token) return

    const subscribeParam = Array.isArray(subscribe)
      ? subscribe.join(',')
      : subscribe

    if (transport === 'sse') {
      return connectSSE(
        token,
        subscribeParam,
        mode,
        queryClient,
        stableOnLiveEvent,
        eventSourceRef,
      )
    }

    if (transport === 'socketio') {
      return connectSocketIO(
        token,
        mode,
        queryClient,
        stableOnLiveEvent,
        socketRef,
      )
    }

    // Unknown transport — no-op
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, mode, enabled, transport, subscribeKey, queryClient])
}

// ── Convenience hook ───────────────────────────────────────────────────

/**
 * Subscribe to real-time changes for a **single model** and automatically
 * invalidate its React Query cache entries.
 *
 * This is a thin wrapper around {@link useLiveInvalidation} for the
 * common case where a view only cares about one model.
 *
 * @example
 * ```tsx
 * function LeadList({ token }: { token: string }) {
 *   useLiveModel(token, 'crm_lead')
 *   const { data } = useModelList({ model: 'crm_lead', token, page: 1, pageSize: 20 })
 *   // ...
 * }
 * ```
 */
export function useLiveModel(
  token: string,
  model: string,
  enabled = true,
): void {
  useLiveInvalidation({
    token,
    subscribe: [model],
    mode: 'auto',
    enabled,
  })
}
