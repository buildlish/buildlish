import type { Request, Response, Router as RouterType } from '@buildlish/core'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Router } = require('express') as { Router: () => RouterType }
import { StarterPromptRegistry } from '../services/StarterPromptRegistry'

/**
 * Read-only registry endpoint for the AssistantPanel WelcomeCard.
 *
 *   GET /api/ai/starter-prompts
 *     ?persona=<code>             optional persona filter
 *
 * Returns the registered prompts grouped by section:
 *
 *   { sections: [ { section: 'Suggested', items: [ { id, label, ... } ] } ] }
 *
 * The frontend renders sections in returned order; empty array means
 * "no modules contributed prompts" and the panel should show just the
 * hero with no suggestion list — that's the "no fake hardcoded
 * suggestions" baseline.
 */
export function createStarterPromptsRouter(): RouterType {
  const router = Router()

  router.get('/starter-prompts', async (req: Request, res: Response) => {
    try {
      const persona = typeof req.query.persona === 'string' ? req.query.persona : undefined
      // Loaded-modules gate: the ModuleLoader on the gateway knows
      // which modules booted; we look it up via a late require so the
      // ai module doesn't hard-depend on its public shape.
      let loadedModules: string[] | undefined
      try {
        const core: any = await import('@buildlish/core')
        if (core?.ModuleLoader?.getInstance) {
          const loader = core.ModuleLoader.getInstance()
          loadedModules = loader?.getLoadedModules?.()?.map((m: any) => m?.manifest?.code).filter(Boolean)
        }
      } catch { /* loader unavailable — let registry treat as permissive */ }

      const sections = StarterPromptRegistry.list({ persona, loadedModules })
      return res.json({ ok: true, data: { sections } })
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  return router
}
