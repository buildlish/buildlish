import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { Contact } from '../../models/Contact.model'

/**
 * FindContactsSkill — Yahya's first dynamic-UI pilot.
 *
 * Returns a filtered list of contacts AND an artifact descriptor
 * that the AssistantPanel canvas renders as the real interactive
 * contacts view. The user sees their actual data + the same
 * widgets that exist in the Contacts app, rendered inline by
 * Yahya without leaving the conversation.
 *
 * Auto-registered as the MCP / ToolRegistry tool:
 *
 *   skill.contacts.find_contacts
 *
 * by SkillMcpBridge at boot. Both `output.artifact` and
 * `output.data` flow through the SSE protocol — artifact swaps
 * the canvas, data shows as a tool_result summary in chat.
 */
export class FindContactsSkill extends BaseSkill {
  readonly name = 'find_contacts'
  readonly description =
    'Search contacts (people + companies) by name, email, phone, kind, or tag. Returns matching rows AND opens the live contacts list on the artifact canvas so the user can keep working with the results.'

  readonly inputSchema = {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Free-text search across name / email / phone.' },
      kind:  { type: 'string', enum: ['individual', 'company'], description: 'Restrict to a contact kind.' },
      limit: { type: 'integer', default: 25, maximum: 200 },
      /** When true, only return rows; skip the artifact open. */
      silent: { type: 'boolean', default: false },
    },
  }

  readonly requiredTools: string[] = []
  readonly requiresApproval = false

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const query = String(input.query ?? '').trim()
    const kind = input.kind ? String(input.kind) : undefined
    const limit = clamp(Number(input.limit ?? 25), 1, 200)
    const silent = !!input.silent

    // Build the same kind of domain expression the views use. The
    // shape ["field", "op", value] is what ViewArtifact.filters
    // accepts on the canvas side, so we can reuse it verbatim.
    const filters: any[][] = []
    if (kind) filters.push(['kind', '=', kind])
    if (query) filters.push(['name', 'ilike', `%${query}%`])

    let rows: any[] = []
    try {
      rows = await Contact.findAll({
        where: filtersToWhere(filters),
        limit,
      } as any)
    } catch (err: any) {
      return {
        success: false,
        error: `Contact lookup failed: ${err?.message || err}`,
      }
    }

    // Compact summary the agent surfaces in chat. Keep it terse —
    // the real list lives on the canvas, the chat is for context.
    const summary = rows.length === 0
      ? `No contacts matched ${describeFilters(query, kind)}.`
      : `${rows.length} contact${rows.length === 1 ? '' : 's'} matched ${describeFilters(query, kind)}.`

    const output: Record<string, any> = {
      count: rows.length,
      rows: rows.map((r) => ({
        id: r.id, name: r.name, kind: r.kind, code: r.code, jobTitle: r.jobTitle,
      })),
    }

    // Artifact opens the same model view the user would see if they
    // navigated to Contacts from the menu. Interactive=true means
    // they can edit inline, click into a row, etc.
    if (!silent) {
      output.artifact = {
        type: 'artifact',
        kind: 'view',
        id: `contacts-${Date.now()}`,
        title: query || (kind ? `${capitalize(kind)} contacts` : 'Contacts'),
        payload: {
          model: 'contacts',
          filters,
          interactive: true,
        },
      }
    }

    return {
      success: true,
      message: summary,
      output,
    }
  }
}

// ── helpers ──────────────────────────────────────────────────────

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

function describeFilters(query: string, kind?: string): string {
  const parts: string[] = []
  if (query) parts.push(`"${query}"`)
  if (kind) parts.push(`kind=${kind}`)
  return parts.length === 0 ? 'all contacts' : parts.join(' · ')
}

/**
 * findAll's `where` is a key-value AND map by default. For the
 * mixed ops here (=, ilike) we collapse simple equals into `where`
 * and let the engine handle ilike fallbacks. If you need full
 * domain support, swap to db.query() with a hand-built WHERE.
 */
function filtersToWhere(filters: any[][]): Record<string, any> {
  const out: Record<string, any> = {}
  for (const [field, op, value] of filters) {
    if (op === '=') out[field] = value
    else if (op === 'ilike') out[field] = { $ilike: value }
    else out[field] = value
  }
  return out
}
