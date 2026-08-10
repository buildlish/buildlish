import type { Request, Response, RouterType } from '@buildlish/core'

import { AiAgent } from '../models/AiAgent.model'
import { Router } from "@buildlish/core";

/**
 * GET /api/ai/agents — list active agents the user can pick from.
 *
 * Dynamic: every row in `ai_agents` shows up. SkillRegistry's
 * discoverAll() upserts a row per `modules/<m>/ai/agents/*.ts` at
 * boot, so installing a module that ships agent definitions
 * surfaces them here automatically — no UI changes needed.
 *
 * Each row is returned in a thin shape (id / code / name /
 * description / sourceModule / persona). The Yahya client persists
 * the chosen `code` per conversation, so picking an agent on one
 * chat doesn't leak to another.
 */
export function createAgentsRouter(): RouterType {
  const router = Router()

  router.get('/agents', async (_req: Request, res: Response) => {
    try {
      const rows: any[] = await (AiAgent as any).findAll({
        where: { isActive: true },
      } as any)
      const list = (Array.isArray(rows) ? rows : [])
        .map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          description: r.description ?? null,
          sourceModule: r.sourceModule ?? null,
          persona: r.persona ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
      res.json(list)
    } catch (err: unknown) {
      // Empty list rather than 500 so the picker degrades gracefully —
      // the chat still works without a selected agent.
      // eslint-disable-next-line no-console
      console.error('[agents route] /agents failed:', err)
      res.json([])
    }
  })

  return router
}
