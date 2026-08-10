import { ModelRegistry } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'

/**
 * write.* — destructive operations. Every tool here is registered
 * with `requiresApproval: true` so the AssistantPanel surfaces an
 * ApprovalCard before execute() runs. The model's
 * `ai.approvalRequired` array is consulted as an additional gate —
 * if it's set AND doesn't include the op, we skip the approval and
 * just run (the model is explicitly opting OUT of approval for that
 * verb).
 *
 * The actual mutations go through `Model.create / update / delete`
 * (BaseModel) so every audit / lifecycle hook fires exactly as if a
 * REST handler had done it.
 */
export function registerWriteTools(): void {
  // ── write.create ───────────────────────────────────────────────
  ToolRegistry.register({
    name: 'write.create',
    description:
      'Create a new record in a model. Body matches the model\'s field schema. Destructive — surfaces an ApprovalCard unless the model opts out via `ai.approvalRequired`.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Registered table name.' },
        data:  { type: 'object', description: 'Field values for the new record.' },
      },
      required: ['model', 'data'],
    },
    requiresApproval: true,
    async execute(args) {
      const Model = resolveModel(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      if (!opNeedsApproval(Model, 'create')) {
        // No-op — kept here as a documented branch. Tool-level
        // requiresApproval drives the actual UI gating.
      }
      try {
        const row: any = await Model.create((args.data as any) || {})
        return {
          ok: true,
          summary: `Created ${args.model} ${row?.id ? `#${String(row.id).slice(0, 8)}` : ''}`.trim(),
          data: row,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── write.update ───────────────────────────────────────────────
  ToolRegistry.register({
    name: 'write.update',
    description:
      'Update fields on an existing record by id. Only the keys in `data` are touched — other fields are preserved. Destructive — surfaces an ApprovalCard.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        id:    { type: 'string' },
        data:  { type: 'object', description: 'Partial field values to set.' },
      },
      required: ['model', 'id', 'data'],
    },
    requiresApproval: true,
    async execute(args) {
      const Model = resolveModel(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      try {
        await Model.update(String(args.id), (args.data as any) || {})
        const row: any = await Model.findById(String(args.id))
        return {
          ok: true,
          summary: `Updated ${args.model}#${String(args.id).slice(0, 8)}`,
          data: row,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── write.delete ───────────────────────────────────────────────
  ToolRegistry.register({
    name: 'write.delete',
    description:
      'Delete one or more records by id. Honors the model\'s soft-delete config. Destructive — surfaces an ApprovalCard.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        ids:   { type: 'array', items: { type: 'string' } },
      },
      required: ['model', 'ids'],
    },
    requiresApproval: true,
    async execute(args) {
      const Model = resolveModel(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      const ids = Array.isArray(args.ids) ? (args.ids as string[]).map(String) : []
      if (ids.length === 0) return { ok: false, error: 'write.delete requires at least one id' }
      try {
        let deleted = 0
        for (const id of ids) {
          try { await Model.delete(id); deleted++ } catch { /* skip failures */ }
        }
        return {
          ok: true,
          summary: `Deleted ${deleted} / ${ids.length} ${args.model} record${ids.length === 1 ? '' : 's'}`,
          data: { deleted, requested: ids.length },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}

// ── helpers ────────────────────────────────────────────────────────

function resolveModel(table: string): any | null {
  return ModelRegistry.get(table) || ModelRegistry.get(table.toLowerCase()) || null
}

/**
 * Check the model's `options.ai.approvalRequired` array. When set,
 * it's the source of truth — only the verbs it contains need
 * approval. When unset, default-approval applies (the tool-level
 * `requiresApproval: true` we register with).
 */
function opNeedsApproval(Model: any, op: 'create' | 'update' | 'delete'): boolean {
  const ai = (Model as any).options?.ai
  if (!ai || !Array.isArray(ai.approvalRequired)) return true
  return ai.approvalRequired.includes(op)
}
