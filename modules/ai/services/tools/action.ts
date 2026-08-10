import { ModelRegistry } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'

/**
 * action.* — invoke server-side actions defined on a model.
 *
 * Actions are catalogued by the base module's `actions` table (one
 * row per discoverable action, with `code`, `model`, `type`,
 * `function`, etc). For server-typed actions we resolve the model
 * and call the named function on the row — same path the FormView's
 * action menu uses. For URL / report actions we surface them as
 * structured data the caller can act on.
 *
 * Discovery is dynamic: any module that ships an `Action` row (or
 * registers one at runtime) shows up here without code changes.
 */
export function registerActionTools(): void {
  // ── action.list ────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'action.list',
    description:
      'List actions available for a given model (or globally). Returns rows with `code`, `name`, `type`, `confirm`, `description`. Use BEFORE action.invoke so the LLM knows what verbs exist on the model — never guess action codes.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Filter to actions whose target is this model.' },
        type:  { type: 'string', description: 'Restrict to a single action type (server / url / report / etc).' },
      },
    },
    async execute(args) {
      const Action = ModelRegistry.get('actions')
      if (!Action) return { ok: false, error: 'actions table not registered' }
      const where: Record<string, any> = { isActive: true }
      if (args.model) where.model = String(args.model)
      if (args.type) where.type = String(args.type)
      try {
        const rows: any[] = await (Action as any).findAll({ where, limit: 200 } as any)
        const list = rows.map((r) => ({
          code: r.code,
          name: r.name,
          description: r.description,
          type: r.type,
          model: r.model,
          target: r.target,
          confirm: r.confirm,
          multi: r.multi,
          icon: r.icon,
        }))
        return {
          ok: true,
          summary: `${list.length} action${list.length === 1 ? '' : 's'}${args.model ? ` on ${args.model}` : ''}`,
          data: list,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── action.invoke ──────────────────────────────────────────────
  // For type=server actions, look up the registered model and call
  // the named `function` on the rows identified by `ids`. Mirrors
  // the existing ActionRunner path used by the form view.
  //
  // For type=url / type=report, return the action descriptor so the
  // caller (UI) can open it appropriately — the LLM is told what to
  // do, and the gateway doesn't navigate behind the user's back.
  ToolRegistry.register({
    name: 'action.invoke',
    description:
      'Invoke a registered action by code on one or more records. For server actions (type=server) the model\'s method runs and returns its result. For url/report actions the descriptor is returned so the UI can open it. Destructive — surfaces an ApprovalCard.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'Action code (from action.list).' },
        ids:  { type: 'array', items: { type: 'string' }, description: 'Record id(s) the action applies to.' },
        params: { type: 'object', description: 'Optional parameter payload passed through to the action.' },
      },
      required: ['code'],
    },
    requiresApproval: true,
    async execute(args) {
      const Action = ModelRegistry.get('actions')
      if (!Action) return { ok: false, error: 'actions table not registered' }
      try {
        const rows: any[] = await (Action as any).findAll({
          where: { code: String(args.code), isActive: true },
          limit: 1,
        } as any)
        const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
        if (!row) return { ok: false, error: `Unknown action "${args.code}"` }

        switch (row.type) {
          case 'server': {
            if (!row.model || !row.function) {
              return { ok: false, error: `Server action "${args.code}" is missing model or function` }
            }
            const Model: any = ModelRegistry.get(row.model)
            if (!Model) return { ok: false, error: `Action target model "${row.model}" not registered` }
            const fn = Model[row.function]
            if (typeof fn !== 'function') {
              return { ok: false, error: `Model ${row.model} has no method "${row.function}"` }
            }
            const result = await fn.call(Model, {
              ids: Array.isArray(args.ids) ? (args.ids as string[]).map(String) : [],
              params: args.params || {},
              action: row,
            })
            return {
              ok: true,
              summary: `Ran ${row.name || args.code}`,
              data: result,
            }
          }
          case 'url':
          case 'report':
          case 'window':
          case 'client':
          case 'wizard':
            // Hand the descriptor to the caller — UI navigation / open
            // is the caller's responsibility (we'd otherwise blindly
            // navigate the user away from their current page).
            return {
              ok: true,
              summary: `${row.type} action descriptor`,
              data: { action: row, ids: args.ids ?? [], params: args.params ?? {} },
            }
          default:
            return { ok: false, error: `Unsupported action type "${row.type}"` }
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}
