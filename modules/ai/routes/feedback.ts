import type { Request, Response, RouterType } from '@buildlish/core'

import { SuggestionService } from '../services/SuggestionService'
import { MemoryStore } from '../services/MemoryStore'
import { Router } from "@buildlish/core";

/**
 * POST /api/ai/feedback — record a user verdict on a Yahya turn.
 *
 * Body:
 *   {
 *     turnId:        string,         // assistant turn id from the chat
 *     conversationId: string,        // useAssistant currentConversationId
 *     verdict:       'up' | 'down',
 *     note?:         string,         // free-text comment from the user
 *     subjectModel?: string,         // optional — the record/view in focus
 *     subjectId?:    string,
 *     agentCode?:    string,
 *     summary?:      string,         // one-line summary of what the turn did
 *   }
 *
 * Flow:
 *   1. Synthesise an `AiSuggestion` of kind `chat_response` so the
 *      verdict feeds the same training-signal pipeline that
 *      record-level suggestions use.
 *   2. Resolve the verdict via `SuggestionService.verdict` — this
 *      writes a preference memory that the NEXT run on the same
 *      subject (or agent / conversation) will see.
 *   3. ALSO write a direct `kind=preference` memory so that even
 *      conversation-level "Yahya, stop being so formal" feedback —
 *      which doesn't anchor to a record — sticks for the user.
 *
 * Errors are caught and returned as JSON; the chat UI shows a small
 * toast on failure but doesn't break the chat.
 */
export function createFeedbackRouter(): RouterType {
  const router = Router()

  router.post('/feedback', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const verdict = body.verdict === 'up' ? 'accepted' : body.verdict === 'down' ? 'rejected' : null
      if (!verdict) {
        return res.status(400).json({ ok: false, error: 'verdict must be "up" or "down"' })
      }
      const turnId = String(body.turnId || '')
      const note = body.note ? String(body.note) : undefined
      const summary = body.summary ? String(body.summary).slice(0, 200) : 'Chat response feedback'
      const userId = resolveUserId(req)

      // 1. Synthesise a suggestion so the verdict feeds the existing
      //    SuggestionService → memory pipeline.
      let suggestionId: string | null = null
      let memoryId: string | null = null
      try {
        const subjectModel = body.subjectModel ? String(body.subjectModel) : 'ai_chat'
        const subjectId = body.subjectId ? String(body.subjectId) : turnId || `chat_${Date.now()}`
        const created = await SuggestionService.suggest({
          subjectModel,
          subjectId,
          kind: 'other',
          proposal: {
            turnId,
            conversationId: body.conversationId ? String(body.conversationId) : null,
            agentCode: body.agentCode ? String(body.agentCode) : null,
            summary,
          },
          summary,
          explanation: note,
          confidence: verdict === 'accepted' ? 0.9 : 0.1,
        })
        suggestionId = (created as any)?.id ?? null

        if (suggestionId) {
          const result = await SuggestionService.verdict({
            suggestionId,
            verdict,
            userId: userId ?? undefined,
            note,
          })
          memoryId = (result as any)?.memoryId ?? null
        }
      } catch (e) {
        // SuggestionService failures shouldn't block the direct memory
        // write below — the chat still benefits.
        // eslint-disable-next-line no-console
        console.error('[feedback route] SuggestionService.verdict failed:', e)
      }

      // 2. Direct preference memory so conversation-level feedback —
      //    which often doesn't anchor on a record — also persists.
      try {
        const memText = verdict === 'accepted'
          ? `User approved Yahya response: ${summary}${note ? ` — note: ${note}` : ''}`
          : `User disliked Yahya response: ${summary}${note ? ` — note: ${note}` : ''}`
        const directMem: any = await MemoryStore.write({
          kind: 'preference',
          text: memText,
          scope: userId ? 'user' : 'tenant',
          userId: userId ?? undefined,
          agentCode: body.agentCode ? String(body.agentCode) : undefined,
          confidence: verdict === 'accepted' ? 0.9 : 0.6,
          source: 'chat_feedback',
        })
        if (!memoryId) memoryId = directMem?.id ?? null
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[feedback route] direct memory write failed:', e)
      }

      // 3. Skill-level verdict — when the body includes
      //    `skillCodes`, propagate to each skill's avgVerdictScore.
      //    Lets the AgentScoreboard + KnowledgeGraph rank skills
      //    by user reception, not just success/failure binary.
      try {
        const skillCodes: string[] = Array.isArray(body.skillCodes) ? body.skillCodes : []
        if (skillCodes.length > 0) {
          const { AiSkill } = await import('../models/AiSkill.model.js')
          const delta = verdict === 'accepted' ? 0.1 : -0.15
          for (const code of skillCodes) {
            const rows: any[] = await (AiSkill as any).findAll({
              where: { code }, limit: 1,
            } as any).catch(() => [])
            const skill = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
            if (!skill) continue
            const prev = typeof skill.avgVerdictScore === 'number' ? skill.avgVerdictScore : 0.5
            const next = Math.max(0, Math.min(1, prev + delta))
            await (AiSkill as any).update(skill.id, { avgVerdictScore: next }).catch(() => null)
            // Bump the knowledge-graph node score so graph slices
            // hoist skills that resonate with users.
            try {
              // @ts-ignore — optional dep
              const km = await import('@buildlish/module-knowledge').catch(() => null)
              if (km) {
                const node: any[] = await (km as any).KnowledgeNode.findAll({
                  where: { refModel: 'ai_skills', refId: skill.id }, limit: 1,
                }).catch(() => [])
                if (Array.isArray(node) && node.length > 0) {
                  await (km as any).KnowledgeGraph.recomputeScore(node[0].id)
                }
              }
            } catch { /* tolerate */ }
          }
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[feedback route] skill verdict propagate failed:', e)
      }

      res.json({ ok: true, suggestionId, memoryId })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[feedback route] failed:', err)
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

function resolveUserId(req: Request): string | null {
  // The shell's apiAuthenticate middleware places the resolved user on
  // req.user — for the dev-anon path we fall back to null so memory
  // gets written at tenant scope.
  const user = (req as any).user
  return user?.id ? String(user.id) : null
}
