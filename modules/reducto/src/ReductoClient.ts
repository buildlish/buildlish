/**
 * ReductoClient — thin typed wrapper around Reducto's REST API.
 *
 *   const client = await ReductoClient.forDefault()
 *   const upload = await client.upload(fileBuffer, 'invoice.pdf', 'application/pdf')
 *   const result = await client.parse(upload.document_url, { ocr_mode: 'agentic' })
 *   const fields = await client.extract(upload.document_url, schema)
 *
 * Endpoints exercised:
 *   POST /upload              multipart file upload → presigned URL
 *   POST /parse               { document_url, options } → chunks + content
 *   POST /extract             { document_url, schema, system_prompt, … } → JSON
 *   POST /split               { document_url, split_description } → sections
 *   POST /pipeline            combined parse→split→extract
 *   GET  /health              connectivity probe
 *
 * All calls raise `ReductoApiError` on non-2xx — callers surface the
 * status + body in the ReductoParseJob.errorMessage field.
 */
import { logger } from '@buildlish/core'
import { ReductoCredential } from '../models/ReductoCredential.model'

export class ReductoApiError extends Error {
  status: number
  body: any
  constructor(message: string, status: number, body: any) {
    super(message)
    this.name = 'ReductoApiError'
    this.status = status
    this.body = body
  }
}

export interface UploadResult {
  document_url: string
  file_id?: string
  expires_at?: string
}

export interface ParseChunk {
  content: string
  blocks?: Array<{
    type: string
    content: string
    bbox?: [number, number, number, number]
    page?: number
  }>
  embed?: string
  enrichment_success?: boolean
  metadata?: Record<string, any>
}

export interface ParseUsage {
  num_pages?: number
  num_seconds?: number
  num_units?: number
  credits_used?: number
}

export interface ParseResponse {
  result: {
    chunks?: ParseChunk[]
    pdf_url?: string
    content?: string
  }
  usage?: ParseUsage
  duration?: number
  job_id?: string
}

export interface ExtractResponse {
  result: any
  citations?: any
  usage?: ParseUsage
  duration?: number
  job_id?: string
}

export interface SplitResponse {
  result: {
    sections: Array<{ name: string; partition_key?: string; pages?: number[] }>
  }
  usage?: ParseUsage
  duration?: number
}

export interface PipelineResponse {
  parse?: ParseResponse
  split?: SplitResponse
  extract?: ExtractResponse
  usage?: ParseUsage
  duration?: number
}

export interface ClientOptions {
  credentialId?: string
  apiKey?: string
  baseUrl?: string
  timeoutMs?: number
}

export class ReductoClient {
  readonly baseUrl: string
  readonly credentialId: string | null
  private readonly apiKey: string
  private readonly timeoutMs: number

  constructor(apiKey: string, baseUrl: string, credentialId: string | null = null, timeoutMs = 120_000) {
    this.apiKey = apiKey
    this.baseUrl = baseUrl.replace(/\/$/, '')
    this.credentialId = credentialId
    this.timeoutMs = timeoutMs
  }

  /**
   * Build a client from a specific credential row. Throws if the row
   * has no resolvable API key.
   */
  static async fromCredential(credentialId: string): Promise<ReductoClient> {
    const row: any = await ReductoCredential.findById(credentialId)
    if (!row) throw new Error(`[reducto] credential ${credentialId} not found`)
    const apiKey = await ReductoCredential.getDecryptedKey(credentialId)
    if (!apiKey) throw new Error(`[reducto] credential ${credentialId} has no API key`)
    return new ReductoClient(apiKey, row.baseUrl || 'https://platform.reducto.ai', credentialId)
  }

  /**
   * Build a client from the tenant's default active credential, falling
   * back to the REDUCTO_API_KEY env when no row exists. Returns null if
   * nothing is configured — callers should surface a "configure Reducto"
   * notice rather than throwing.
   */
  static async forDefault(): Promise<ReductoClient | null> {
    const def = await ReductoCredential.getDefault().catch(() => null)
    if (def) {
      const apiKey = await ReductoCredential.getDecryptedKey(def.id)
      if (apiKey) return new ReductoClient(apiKey, def.baseUrl || 'https://platform.reducto.ai', def.id)
    }
    const envKey = process.env.REDUCTO_API_KEY
    if (envKey) return new ReductoClient(envKey, process.env.REDUCTO_BASE_URL || 'https://platform.reducto.ai', null)
    return null
  }

  private async request<T>(path: string, init: RequestInit & { json?: any } = {}): Promise<T> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    }
    let body = init.body
    if (init.json !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(init.json)
    }

    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs)
    try {
      const res = await fetch(url, { ...init, headers, body, signal: ctrl.signal })
      const text = await res.text()
      const parsed = text ? safeJson(text) : null
      if (!res.ok) {
        throw new ReductoApiError(
          `Reducto ${path} → HTTP ${res.status}: ${typeof parsed === 'string' ? parsed : (parsed?.detail || parsed?.message || text.slice(0, 500))}`,
          res.status,
          parsed,
        )
      }
      return parsed as T
    } finally {
      clearTimeout(timer)
    }
  }

  // ─── Upload ────────────────────────────────────────────────────
  /**
   * Upload a file to Reducto's signed-URL bucket. Returns the
   * `document_url` that subsequent /parse, /extract, /split calls
   * accept. If `data` is a string URL, this is a no-op pass-through
   * — Reducto's parse endpoints accept any publicly fetchable URL.
   */
  async upload(data: Buffer | Blob | string, filename = 'document', mimeType = 'application/octet-stream'): Promise<UploadResult> {
    if (typeof data === 'string' && /^https?:\/\//i.test(data)) {
      return { document_url: data }
    }
    const form = new FormData()
    const blob = typeof Blob !== 'undefined' && data instanceof Blob
      ? data
      : new Blob([data as any], { type: mimeType })
    form.append('file', blob, filename)
    return this.request<UploadResult>('/upload', { method: 'POST', body: form as any })
  }

  // ─── Parse ─────────────────────────────────────────────────────
  async parse(documentUrl: string, options: Record<string, any> = {}): Promise<ParseResponse> {
    return this.request<ParseResponse>('/parse', {
      method: 'POST',
      json: {
        document_url: documentUrl,
        options,
        advanced_options: options.advanced_options ?? undefined,
      },
    })
  }

  // ─── Extract ──────────────────────────────────────────────────
  async extract(
    documentUrl: string,
    schema: any,
    opts: { system_prompt?: string; array_mode?: boolean; generate_citations?: boolean; options?: Record<string, any> } = {},
  ): Promise<ExtractResponse> {
    return this.request<ExtractResponse>('/extract', {
      method: 'POST',
      json: {
        document_url: documentUrl,
        schema,
        system_prompt: opts.system_prompt,
        array_mode: opts.array_mode,
        generate_citations: opts.generate_citations,
        options: opts.options,
      },
    })
  }

  // ─── Split ────────────────────────────────────────────────────
  async split(documentUrl: string, splitDescription: Array<{ name: string; description: string; partition_key?: string }>): Promise<SplitResponse> {
    return this.request<SplitResponse>('/split', {
      method: 'POST',
      json: { document_url: documentUrl, split_description: splitDescription },
    })
  }

  // ─── Pipeline ─────────────────────────────────────────────────
  async pipeline(documentUrl: string, body: Record<string, any>): Promise<PipelineResponse> {
    return this.request<PipelineResponse>('/pipeline', {
      method: 'POST',
      json: { document_url: documentUrl, ...body },
    })
  }

  // ─── Health ───────────────────────────────────────────────────
  async health(): Promise<boolean> {
    try {
      await this.request('/health', { method: 'GET' })
      return true
    } catch (err) {
      logger.warn(`[reducto] health check failed: ${(err as Error).message}`)
      return false
    }
  }
}

function safeJson(text: string): any {
  try { return JSON.parse(text) } catch { return text }
}
