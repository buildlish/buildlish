/**
 * Thin client used by Next.js (server components, route handlers) and
 * eventually by the CLI / platform-sdk to talk to the platform control
 * plane API.
 *
 * The control-plane API is auto-generated from modules/platform via the
 * @buildlish/core ApiRouter and lives at $PLATFORM_API_URL (default:
 * http://localhost:3300/api/v1 — the orchestrator service).
 *
 * Auth is a bearer token: either a session cookie exchanged for an
 * internal JWT in middleware, or a platform_api_keys row.
 */

const DEFAULT_BASE = process.env.PLATFORM_API_URL ?? 'http://localhost:3300/api/v1'

export interface PlatformClientOptions {
  baseUrl?: string
  token?: string
  fetch?: typeof fetch
}

export class PlatformClient {
  private readonly baseUrl: string
  private readonly token?: string
  private readonly fetchFn: typeof fetch

  constructor(opts: PlatformClientOptions = {}) {
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE).replace(/\/$/, '')
    this.token = opts.token
    this.fetchFn = opts.fetch ?? fetch
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers)
    headers.set('Accept', 'application/json')
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (this.token) headers.set('Authorization', `Bearer ${this.token}`)

    const res = await this.fetchFn(`${this.baseUrl}${path}`, { ...init, headers })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`PlatformClient ${init.method ?? 'GET'} ${path} → ${res.status}: ${body}`)
    }
    return (await res.json()) as T
  }

  workspaces  = { list: () => this.request<unknown[]>('/platform_workspaces') }
  environments = { list: () => this.request<unknown[]>('/platform_environments') }
  deployments  = { list: () => this.request<unknown[]>('/platform_deployments') }
}

export const platform = new PlatformClient()
