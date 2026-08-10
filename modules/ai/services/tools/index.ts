import { registerReadTools } from './read'
import { registerWriteTools } from './write'
import { registerSqlTools } from './sql'
import { registerActionTools } from './action'
import { registerWorkflowTools } from './workflow'
import { registerContextTools } from './context'
import { registerFieldTools } from './field'
import { registerSkillTools } from './skill'

/**
 * registerNamespacedTools — registers the namespace-organized tool
 * surface Yahya uses inside the AssistantPanel.
 *
 *   read.*     — non-mutating data access (list, read, search, related)
 *   write.*    — create / update / delete (approval-gated)
 *   sql.*      — read-only SQL (gated behind `db:read_sql` scope)
 *   action.*   — invoke server actions discovered from the base
 *                module's `actions` table
 *   workflow.* — list_available / transition / run
 *   context.*  — discovery: list_models / model / field / service /
 *                list_views
 *
 * Skills (`skill.<module>.<name>`) and the live cursor (`ui.act`)
 * are registered separately — by SkillMcpBridge and ToolRegistry
 * built-ins respectively — and complement this set.
 *
 * Idempotent: ToolRegistry.register overwrites entries with the
 * same name, so calling this twice (e.g. after a hot-reload) is
 * safe.
 */
export function registerNamespacedTools(): void {
  registerReadTools()
  registerWriteTools()
  registerSqlTools()
  registerActionTools()
  registerWorkflowTools()
  registerContextTools()
  registerFieldTools()
  registerSkillTools()
}

export {
  registerReadTools,
  registerWriteTools,
  registerSqlTools,
  registerActionTools,
  registerWorkflowTools,
  registerContextTools,
  registerFieldTools,
}
