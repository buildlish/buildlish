import type { Request, Response, RouterType } from '@buildlish/core'

import { ToolRegistry } from '../services/ToolRegistry'
import { Router } from "@buildlish/core";

/**
 * Field-level AI endpoints — thin HTTP wrappers around the
 * `field.*` tools so the inline `<FieldAiButton>` over a form
 * field can call them without going through the SSE assistant
 * loop.
 *
 *   POST /api/ai/field/explain   { model, field }
 *   POST /api/ai/field/suggest   { model, field, record?, subjectId? }
 *   POST /api/ai/field/validate  { model, field, value, subjectId? }
 *
 * Each one delegates to ToolRegistry.execute so the security model
 * (visibility filter, scope check) stays in one place. Results are
 * returned as `{ ok, summary, data, error }` matching ToolResult.
 */
export function createFieldRouter(): RouterType {
  const router = Router()

  for (const verb of ['explain', 'suggest', 'validate']) {
    router.post(`/field/${verb}`, async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>
        const identity = resolveIdentity(req)
        const result = await ToolRegistry.execute(`field.${verb}`, body, {
          identity,
          conversationId: String(req.headers['x-conversation-id'] ?? ''),
        })
        res.json(result)
      } catch (err: any) {
        // eslint-disable-next-line no-console
        console.error(`[field route] field.${verb} failed:`, err)
        res.status(500).json({ ok: false, error: err?.message || String(err) })
      }
    })
  }

  return router
}

function resolveIdentity(req: Request) {
  const user = (req as any).user
  return {
    userId: user?.id ? String(user.id) : 'dev',
    tenantId: user?.tenantId ? String(user.tenantId) : 'dev',
    scopes: Array.isArray(user?.scopes) ? user.scopes : [],
  }
}
