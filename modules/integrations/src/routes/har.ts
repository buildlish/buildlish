import { Request, Response, Router } from 'express'
import { CapturedHar } from '../../models/CapturedHar.model'

const router: Router = Router()

/**
 * POST /api/integrations/captures
 * Upload a HAR file as JSON. Response body shape:
 *   { name?: string, description?: string, har: <HAR 1.2 object> }
 *
 * The HAR is parsed minimally — host, request count, captured-at,
 * duration — and stored as a CapturedHar row. The raw HAR stays
 * intact in `raw` for re-analysis later.
 */
router.post('/captures', async (req: Request, res: Response) => {
  try {
    const { name, description, har } = req.body || {}
    if (!har || typeof har !== 'object' || !har.log || !Array.isArray(har.log.entries)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_HAR',
          message: 'Request body must include a HAR 1.2 object with `log.entries`.',
        },
      })
    }

    // ── Minimal HAR parse ──
    const entries: any[] = har.log.entries
    const requestCount = entries.length

    // Most-frequent host across the capture (typically the SaaS we're
    // integrating with; XHRs to third-party CDNs etc. are noise).
    const hostFreq = new Map<string, number>()
    for (const e of entries) {
      try {
        const u = new URL(e?.request?.url || '')
        hostFreq.set(u.host, (hostFreq.get(u.host) || 0) + 1)
      } catch {
        // Malformed URL — skip without failing the whole upload.
      }
    }
    const host = [...hostFreq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null

    // Time span — first request's startedDateTime → last request's
    // startedDateTime + time (HAR's per-entry `time` is total ms).
    let capturedAt: Date | null = null
    let durationMs: number | null = null
    if (entries.length > 0) {
      const first = entries[0]
      const last = entries[entries.length - 1]
      capturedAt = first?.startedDateTime ? new Date(first.startedDateTime) : null
      if (capturedAt && last?.startedDateTime) {
        const lastStart = new Date(last.startedDateTime).getTime()
        durationMs = Math.round(lastStart - capturedAt.getTime() + (last.time || 0))
      }
    }

    const row = await CapturedHar.create<any>({
      name: name || `Capture from ${host || 'unknown'} (${new Date().toISOString().slice(0, 10)})`,
      description: description || null,
      host,
      requestCount,
      capturedAt,
      durationMs,
      raw: har,
    })

    return res.json({ success: true, data: row })
  } catch (e: any) {
    return res.status(500).json({
      success: false,
      error: { code: 'UPLOAD_FAILED', message: e?.message || String(e) },
    })
  }
})

/**
 * GET /api/integrations/captures/:id/requests
 * Return a slim view of every request in the capture — exactly what
 * the HAR Viewer UI needs without shipping the full HAR (which can be
 * megabytes). Used by the "mark target request" picker.
 */
router.get('/captures/:id/requests', async (req: Request, res: Response) => {
  try {
    const row = await CapturedHar.findById<any>(req.params.id!)
    if (!row) {
      return res.status(404).json({
        success: false,
        error: { code: 'CAPTURE_NOT_FOUND', message: 'Capture not found' },
      })
    }
    const entries: any[] = row.raw?.log?.entries || []
    const slim = entries.map((e: any, idx: number) => ({
      index: idx,
      method: e?.request?.method || 'GET',
      url: e?.request?.url || '',
      status: e?.response?.status || 0,
      mimeType: e?.response?.content?.mimeType || '',
      bytes: e?.response?.content?.size || 0,
      timeMs: Math.round(e?.time || 0),
      startedAt: e?.startedDateTime || null,
      // First 200 chars of the response body — enough for the viewer to
      // preview without us shipping every full payload back.
      responsePreview: typeof e?.response?.content?.text === 'string'
        ? e.response.content.text.slice(0, 200)
        : null,
    }))
    return res.json({ success: true, data: { capture: { id: row.id, name: row.name, host: row.host }, requests: slim } })
  } catch (e: any) {
    return res.status(500).json({
      success: false,
      error: { code: 'READ_FAILED', message: e?.message || String(e) },
    })
  }
})

export default router
