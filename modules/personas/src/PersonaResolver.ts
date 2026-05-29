import { ModelRegistry, DomainEngine, logger } from '@buildlish/core'

/**
 * PersonaResolver — figures out which persona a logged-in user belongs
 * to. Walks the personas table in priority order and returns the first
 * one whose matchRules evaluate truthy against a user_context projection.
 *
 * No silent fallback. If nothing matches, returns null and the frontend
 * shows a diagnostic shell asking the operator to assign a persona.
 * Operators wanting a catch-all simply add a persona with empty
 * matchRules and a high priority number.
 */

export interface ResolvedPersona {
  code: string
  name: string
  shellCode: string
  defaultRoute: string
  subdomain: string | null
  parentCode: string | null
  metadata: Record<string, any> | null
  chain: string[]               // [self, parent, grandparent, …]
  matchedBy: 'rules' | 'forced' // 'forced' when subdomain/custom-domain bound
}

export interface UserLike {
  id?: string
  tenantId?: string
  email?: string
  type?: string
  status?: string
  companyId?: string | null
  departmentId?: string | null
  branchId?: string | null
  groups?: string[]
  permissions?: string[]
  metadata?: Record<string, any>
  [key: string]: any
}

/**
 * Filter a menu tree to only the entries visible to a given persona.
 *
 * A menu is visible when:
 *   - its `personas` array is null/missing/empty (visible to all), OR
 *   - its `personas` array contains the resolved persona's code OR
 *     any ancestor persona code from the cascade chain.
 *
 * The chain check lets parent personas inherit menu visibility from
 * their children's overrides without operators having to copy codes.
 */
export function filterMenusByPersona<M extends { personas?: string[] | null; children?: M[] }>(
  menus: M[],
  personaChain: string[],
): M[] {
  const visible = (m: M): boolean => {
    if (!m.personas || m.personas.length === 0) return true
    return m.personas.some((code) => personaChain.includes(code))
  }

  const walk = (list: M[]): M[] =>
    list
      .filter(visible)
      .map((m) => (m.children ? { ...m, children: walk(m.children) } : m))

  return walk(menus)
}

export class PersonaResolver {
  /**
   * Resolve the persona for a normally-logged-in user against the
   * current tenant's personas. Returns null when nothing matches.
   */
  static async resolveForUser(user: UserLike): Promise<ResolvedPersona | null> {
    const PersonaModel = ModelRegistry.getAllModels().get('personas') as any
    if (!PersonaModel) {
      logger.warn('[personas] resolver called before personas table is registered')
      return null
    }

    const all: any[] = await PersonaModel.findAll({
      where: { isActive: true },
      orderBy: ['priority', 'code'],
      limit: 1000,
    }).catch(() => [])
    if (all.length === 0) return null

    const ctx = this.userContext(user)

    for (const persona of all) {
      if (this.matches(persona.matchRules, ctx)) {
        return this.buildResolved(persona, all, 'rules')
      }
    }
    return null
  }

  /**
   * Resolve a persona by its code. Used when a subdomain or custom
   * domain has already determined the persona; we still need its
   * shell/route/parent-chain metadata.
   */
  static async resolveByCode(code: string): Promise<ResolvedPersona | null> {
    const PersonaModel = ModelRegistry.getAllModels().get('personas') as any
    if (!PersonaModel) return null

    const all: any[] = await PersonaModel.findAll({
      where: { isActive: true },
      orderBy: ['priority', 'code'],
      limit: 1000,
    }).catch(() => [])

    const match = all.find((p) => p.code === code)
    if (!match) return null

    return this.buildResolved(match, all, 'forced')
  }

  /**
   * Resolve a persona by host header. Returns the persona ONLY when the
   * host is a persona-specific binding (custom domain or persona
   * subdomain prefix). Returns null for tenant-root hosts so the caller
   * falls back to user-based resolution.
   */
  static async resolveByHost(host: string, tenantSubdomain?: string): Promise<ResolvedPersona | null> {
    const PersonaDomainModel = ModelRegistry.getAllModels().get('persona_domains') as any
    if (PersonaDomainModel) {
      const domainRow = await PersonaDomainModel.findOne({ domain: host, status: 'active' }).catch(() => null)
      if (domainRow) {
        const PersonaModel = ModelRegistry.getAllModels().get('personas') as any
        const persona = PersonaModel ? await PersonaModel.findById(domainRow.personaId).catch(() => null) : null
        if (persona) {
          const all: any[] = await PersonaModel.findAll({ where: { isActive: true }, limit: 1000 }).catch(() => [])
          return this.buildResolved(persona, all, 'forced')
        }
      }
    }

    // {personaSub}.{tenant}.buildlish.com pattern — caller passes the
    // already-stripped tenantSubdomain to disambiguate two-segment hosts.
    if (tenantSubdomain && host.endsWith(`.${tenantSubdomain}`)) {
      const sub = host.slice(0, -1 * (`.${tenantSubdomain}`).length)
      const PersonaModel = ModelRegistry.getAllModels().get('personas') as any
      if (!PersonaModel) return null
      const persona = await PersonaModel.findOne({ subdomain: sub, isActive: true }).catch(() => null)
      if (persona) {
        const all: any[] = await PersonaModel.findAll({ where: { isActive: true }, limit: 1000 }).catch(() => [])
        return this.buildResolved(persona, all, 'forced')
      }
    }

    return null
  }

  // ── Internals ─────────────────────────────────────────────

  /** Project a User into the synthetic shape DomainEngine evaluates against.
   *  Must be NESTED ({ user: { type, ... } }) — DomainEngine.evaluate
   *  splits field paths on '.' and walks the record tree, so a flat
   *  `'user.type'` key would never resolve. */
  private static userContext(user: UserLike): Record<string, any> {
    return {
      user: {
        id:           user.id,
        email:        user.email,
        type:         user.type,
        status:       user.status,
        companyId:    user.companyId ?? null,
        departmentId: user.departmentId ?? null,
        branchId:     user.branchId ?? null,
        tenantId:     user.tenantId,
        groups:       user.groups ?? [],
        permissions:  user.permissions ?? [],
        metadata:     user.metadata ?? {},
      },
    }
  }

  /**
   * Evaluate a matchRules domain expression against the projection.
   * Empty rules array means "match everyone" (catch-all personas).
   */
  private static matches(rules: any, ctx: Record<string, any>): boolean {
    if (!rules || (Array.isArray(rules) && rules.length === 0)) return true
    try {
      return DomainEngine.evaluate(rules, ctx)
    } catch (err: any) {
      logger.warn(`[personas] matchRules evaluation failed: ${err.message}`)
      return false
    }
  }

  /**
   * Materialize a ResolvedPersona including its parent chain so the
   * frontend / view layer can cascade overrides without re-querying.
   */
  private static buildResolved(
    persona: any,
    pool: any[],
    matchedBy: 'rules' | 'forced',
  ): ResolvedPersona {
    const chain: string[] = []
    let cursor: any = persona
    const seen = new Set<string>()
    while (cursor && !seen.has(cursor.code)) {
      chain.push(cursor.code)
      seen.add(cursor.code)
      if (!cursor.parentCode) break
      cursor = pool.find((p) => p.code === cursor.parentCode)
    }

    return {
      code: persona.code,
      name: persona.name,
      shellCode: persona.shellCode,
      defaultRoute: persona.defaultRoute || '/',
      subdomain: persona.subdomain || null,
      parentCode: persona.parentCode || null,
      metadata: persona.metadata || null,
      chain,
      matchedBy,
    }
  }
}
