import type { Request, Response, Router as RouterType } from '@buildlish/core'
import { YahyaRouter } from '../services/YahyaRouter'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Router } = require('express') as { Router: () => RouterType }

/**
 * Inbound webhook router.
 *
 *   POST /api/yahya/webhooks/:channelCode
 *
 * Mounted by the module entry point. The handler intentionally does
 * minimal work: validate that we have a JSON body, hand off to
 * YahyaRouter, and translate the verdict into an HTTP response.
 *
 * Signature verification needs the raw body — Express's `express.json`
 * parses the body before the route handler runs, so we serialise back
 * to a string for HMAC. For higher fidelity, mount this router under a
 * raw-body middleware path; left as a follow-up to keep the auto-API
 * happy.
 */
export function createWebhooksRouter(): RouterType {
  const router = Router()

  router.post('/webhooks/:channelCode', async (req: Request, res: Response) => {
    const channelCode = req.params.channelCode || ''
    if (!channelCode) return res.status(400).json({ ok: false, error: 'missing channelCode' })
    const rawBody = typeof (req as any).rawBody === 'string'
      ? (req as any).rawBody
      : JSON.stringify(req.body || {})

    const headers: Record<string, string> = {}
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers[k.toLowerCase()] = v
      else if (Array.isArray(v) && typeof v[0] === 'string') headers[k.toLowerCase()] = v[0]
    }

    try {
      const result = await YahyaRouter.handleInbound(channelCode, headers, rawBody, req.body)

      if (result.challenge) {
        // Slack URL verification handshake.
        return res.json({ challenge: result.challenge })
      }
      if (!result.ok) {
        return res.status(result.reason === 'signature verification failed' ? 401 : 400)
          .json({ ok: false, error: result.reason })
      }
      return res.json({ ok: true, runIds: result.runIds })
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
