import type { Express, Request, Response } from 'express'
import express from 'express'
import { logger } from '../logger'
import { ComposerEngine } from './ComposerEngine'

/**
 * Mount the Composer HTTP endpoint.
 *
 *   POST /api/ai/compose
 *     body: {
 *       prompt?: string,
 *       toolCall?: { name, args },
 *       history?: [{ role, content }],
 *       model?: string,
 *       stream?: boolean,
 *       systemPreamble?: string,
 *       toolFilter?: string[]   // whitelist of tool names
 *     }
 *
 *   When `stream: true` or `Accept: text/event-stream`, the response is
 *   SSE — each event is one ComposerStreamChunk JSON. Otherwise the
 *   response is a single ComposeResult JSON.
 */

export interface MountComposerOptions {
  path?: string                                                       // default '/api/ai/compose'
  engine?: ComposerEngine
}

export function mountComposerRouter(app: Express, opts: MountComposerOptions = {}): void {
  const router = express.Router()
  router.use(express.json({ limit: '4mb' }))

  const engine = opts.engine || new ComposerEngine()
  const path = opts.path || '/api/ai/compose'

  router.post('/compose', async (req: Request, res: Response) => {
    const wantsStream = req.body?.stream === true
      || (req.headers.accept || '').includes('text/event-stream')

    const composeArgs = {
      prompt: req.body?.prompt,
      toolCall: req.body?.toolCall,
      history: Array.isArray(req.body?.history) ? req.body.history : [],
      model: req.body?.model,
      temperature: req.body?.temperature,
      maxToolHops: req.body?.maxToolHops,
      toolNameFilter: Array.isArray(req.body?.toolFilter)
        ? (name: string) => req.body.toolFilter.includes(name)
        : undefined,
      systemPrompt: req.body?.systemPreamble ? { preamble: req.body.systemPreamble } : undefined,
      toolContext: {
        tenantId: (req as any).tenant?.tenantId,
        userId: (req as any).user?.id,
        meta: { headers: req.headers, locale: (req.headers['x-locale'] as string) || 'en-US' },
      },
    } as any

    // ── Streaming (SSE) ─────────────────────────────────────────────
    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no')
      res.flushHeaders?.()
      const ping = setInterval(() => res.write(`: ping\n\n`), 25_000)
      req.on('close', () => clearInterval(ping))

      try {
        for await (const chunk of engine.stream(composeArgs)) {
          res.write(`data: ${JSON.stringify(chunk)}\n\n`)
          if (chunk.type === 'done' || chunk.type === 'error') break
        }
      } catch (err: any) {
        logger.error('[composer] stream error', err)
        res.write(`data: ${JSON.stringify({ type: 'error', error: err?.message || String(err) })}\n\n`)
      } finally {
        clearInterval(ping)
        res.end()
      }
      return
    }

    // ── Non-streaming ───────────────────────────────────────────────
    try {
      const result = await engine.compose(composeArgs)
      res.json(result)
    } catch (err: any) {
      logger.error('[composer] compose error', err)
      res.status(500).json({ error: err?.message || String(err) })
    }
  })

  // path is something like '/api/ai/compose'; strip the trailing '/compose'
  // since the router declares POST '/compose'.
  const base = path.replace(/\/compose\/?$/, '') || '/api/ai'
  app.use(base, router)
  logger.info(`📡 Composer mounted at ${base}/compose`)
}
