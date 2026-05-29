import { BaseModel, Model } from '@buildlish/core'

/**
 * Surface — a named, customer-configurable experience that runs on the
 * same engine as everything else. Examples: admin panel, customer
 * portal, partner portal, public website, kiosk app.
 *
 * A surface bundles together everything that distinguishes "the
 * employee experience" from "the customer experience" from "the
 * dealer experience":
 *
 *   • Routing      — host (subdomain) and/or pathPrefix that activates it
 *   • UI overrides — which ComponentRegistry slots are swapped
 *                    (login, onboarding, shell, loader, error boundaries)
 *   • Brand        — pinned CompanyTheme that takes priority over the
 *                    active-theme-per-company fallback
 *   • Auth         — provider config (local, OAuth, SAML, magic-link…)
 *   • Access       — which menu patterns are exposed, which personas allowed
 *
 * Resolution happens in the gateway (GET /api/surfaces/resolve) by
 * matching `host` first, then `pathPrefix`, falling back to whichever
 * surface has isDefault=true. If no surfaces are configured at all the
 * frontend uses a built-in "default" surface so a fresh install still
 * boots.
 *
 * Surfaces can be platform-wide (companyId=null) — useful for the
 * admin / portal split a SaaS vendor offers all customers — or
 * tenant-specific (companyId set) so a customer can spin up their own
 * branded portal subdomain without code.
 */
@Model({
  tableName: 'surfaces',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  ai: {
    description: 'A configurable experience (admin panel, customer portal, marketing site, etc.) that runs on the Buildlish engine. Each surface owns its own login screen, onboarding flow, shell, brand, and auth provider — same engine, different surface.',
    module: 'base',
    nameField: 'label',
    summaryFields: ['key', 'label', 'host', 'pathPrefix', 'companyId', 'isDefault', 'status'],
    fields: {
      key: { description: 'Stable identifier used in ComponentRegistry overrides (e.g. "portal" → app.login:surface:portal)', role: 'identifier' },
      label: { description: 'Human-readable name', role: 'name' },
      host: { description: 'Hostname that activates this surface (e.g. portal.acme.com)', role: 'identifier' },
      pathPrefix: { description: 'URL path prefix that activates this surface (e.g. /portal)', role: 'identifier' },
      companyId: { description: 'Owning company — null means platform-wide', role: 'reference' },
      isDefault: { description: 'Fallback surface when no host/path matches', role: 'status' },
    },
  },
})
export class Surface extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ────────────────────────────────────────────────────
    key: { type: 'string', required: true, unique: true, length: 50 },
    label: { type: 'string', required: true, length: 100, translate: true },
    description: { type: 'text' },

    // ── Routing ─────────────────────────────────────────────────────
    // Either or both can be set. If host matches, the path is ignored.
    // If only pathPrefix is set, the surface activates on any host.
    host: { type: 'string', length: 200 },
    pathPrefix: { type: 'string', length: 100 },

    // When no host/path matches an incoming request, isDefault=true
    // wins. Exactly one surface per (companyId or null) should carry
    // this flag — enforced by Surface.beforeCreate/beforeUpdate.
    isDefault: { type: 'boolean', default: false },

    // ── Component slot overrides ───────────────────────────────────
    // Values are ComponentRegistry keys that this surface should use.
    // null = use the global default. The registry already supports
    // `:surface:<key>` scoping, so these fields are an *alternative*
    // for surfaces whose override component is registered under its
    // own canonical key (e.g. "portal.login") rather than as a
    // surface-scoped variant.
    loginComponentId: { type: 'string', length: 100 },
    onboardingComponentId: { type: 'string', length: 100 },
    shellComponentId: { type: 'string', length: 100 },
    loaderComponentId: { type: 'string', length: 100 },
    errorComponentId: { type: 'string', length: 100 },

    // ── Brand ───────────────────────────────────────────────────────
    // Pinned theme — takes precedence over the company's active theme.
    // null means inherit (BrandContext picks active CompanyTheme).
    brandThemeId: { type: 'uuid', reference: { table: 'company_themes', field: 'id' } },

    // ── Auth ────────────────────────────────────────────────────────
    // { provider: 'local' | 'oauth' | 'saml' | 'magic_link' | 'sso',
    //   config: { ... provider-specific ... },
    //   allowSignup: boolean,
    //   requireMfa: boolean }
    authConfig: { type: 'jsonb' },

    // ── Access control ──────────────────────────────────────────────
    // Array of menu path patterns this surface is allowed to expose
    // (glob-style: "crm/*", "sales/orders/*"). null = unrestricted.
    allowedMenuPatterns: { type: 'jsonb' },
    // Array of persona codes allowed to land on this surface. null = all.
    allowedPersonas: { type: 'jsonb' },

    // ── Multi-tenant ────────────────────────────────────────────────
    // null = platform-wide surface available to every tenant.
    // Set = surface only resolves for requests inside that company's tenant.
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },

    // ── Status & metadata ───────────────────────────────────────────
    status: {
      type: 'enum',
      enumName: 'surface_status_enum',
      enum: ['draft', 'active', 'archived'],
      default: 'active',
    },

    // Free-form bag for surface-specific config that doesn't deserve
    // a dedicated column (logo overrides, feature flags, copy tweaks).
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['key'], unique: true },
    { columns: ['host'] },
    { columns: ['pathPrefix'] },
    { columns: ['companyId'] },
    { columns: ['isDefault'] },
    { columns: ['status'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    brandTheme: { type: 'belongsTo', model: 'CompanyTheme', foreignKey: 'brandThemeId' },
  }

  // Enforce a single isDefault=true per (companyId or null) scope.
  // Same pattern CompanyTheme.beforeCreate uses for isActive.
  static async beforeCreate(data: Record<string, any>): Promise<Record<string, any>> {
    if (data.isDefault) await this.demoteOtherDefaults(data.companyId || null)
    return data
  }

  static async beforeUpdate(_id: string, data: Record<string, any>): Promise<Record<string, any>> {
    if (data.isDefault) {
      const current = await this.findById(_id) as any
      if (current) {
        await this.demoteOtherDefaults(current.companyId ?? current.company_id ?? null, _id)
      }
    }
    return data
  }

  private static async demoteOtherDefaults(companyId: string | null, excludeId?: string): Promise<void> {
    const existing: any[] = await this.findAll({
      where: companyId == null
        ? { isDefault: true }
        : { isDefault: true, companyId },
    })
    for (const row of existing) {
      if (excludeId && row.id === excludeId) continue
      const rowCompanyId = row.companyId ?? row.company_id ?? null
      // Only demote within the same scope (platform vs tenant).
      if (rowCompanyId === companyId) {
        await this.update(row.id, { isDefault: false })
      }
    }
  }
}
