import { BaseModel, Model } from '@buildlish/core'

/**
 * BusinessRecipe — a curated configuration bundle for a specific
 * niche × country combination.
 *
 * Each recipe declares:
 *   - matchSignature — which BusinessProfiles it matches (industry,
 *     niche keywords, country, sizeBand)
 *   - modules        — which Buildlish modules to enable
 *   - workflowTemplates — which workflow templates to install (and
 *     with what parameter overrides)
 *   - localizationOverrides — currency, VAT, calendar, einvoicing
 *   - sampleData    — optional seed data the user can populate to
 *     see the app come to life immediately
 *   - tours         — UI tours to surface after provisioning
 *
 * The same niche can have multiple recipes (different countries,
 * different scales). The RecipeMatcher picks the best match and
 * proposes it; the operator can swap.
 *
 * Recipes are data-only. Modules ship their own recipes via
 * `data/recipes.ts`.
 */
@Model({
  tableName: 'business_recipes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class BusinessRecipe extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 200, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    version: { type: 'string', length: 20, default: '1.0.0' },

    // ── Discovery: how the consultant picks this recipe ──────────
    industry: { type: 'string', length: 50, required: true },
    niche: { type: 'string', length: 100 },
    nicheKeywords: { type: 'jsonb', default: [] }, // ["car", "dealer", "auto"]
    countryCodes: { type: 'jsonb', default: [] }, // ["SA"] or [] for any
    sizeBands: { type: 'jsonb', default: [] }, // ["micro", "small"] or [] for any

    // Higher score wins when multiple match
    matchScore: { type: 'integer', default: 50 },

    // ── Configuration: what to install ───────────────────────────
    // Modules to enable for the tenant (by `code` on Module)
    modules: { type: 'jsonb', default: [] }, // [{ code, required, reason }]

    // Workflow templates to instantiate (by template `code`)
    workflowTemplates: { type: 'jsonb', default: [] }, // [{ templateCode, parameters, autoActivate }]

    // Models to surface in the navigation
    surfacedModels: { type: 'jsonb', default: [] }, // [{ model, view, menuLabel }]

    // View customisations — hide/show fields per model
    viewCustomizations: { type: 'jsonb', default: [] }, // [{ viewId, hideFields, requireFields }]

    // Localization defaults applied on provisioning
    localizationOverrides: { type: 'jsonb' }, // { currency, vatRate, calendar, einvoicingScheme, textDirection }

    // Reports to pin to the dashboard
    pinnedReports: { type: 'jsonb', default: [] }, // [{ code, name, view_id }]

    // Sample data: tiny seed so the app isn't empty on first login
    sampleData: { type: 'jsonb', default: [] }, // [{ model, records: [...] }]

    // UI tours to enroll the user in post-provisioning
    tourCodes: { type: 'jsonb', default: [] }, // ["create_first_lead", ...]

    // ── Metadata ─────────────────────────────────────────────────
    tags: { type: 'jsonb', default: [] },
    icon: { type: 'string', length: 100 },
    previewImage: { type: 'text' },
    documentation: { type: 'text' },
    author: { type: 'string', length: 200 },
    source: {
      type: 'enum',
      enumName: 'biz_recipe_source_enum',
      enum: ['system', 'module', 'tenant', 'marketplace'],
      default: 'system',
    },
    sourceModule: { type: 'string', length: 100 },
    installCount: { type: 'integer', default: 0 },
    lastInstalledAt: { type: 'datetime' },

    // Growth path — what to suggest next as the business grows
    // [{ trigger: { sizeBand: 'small', employeeCount: '>10' }, suggestRecipe: '<code>' }]
    growthPath: { type: 'jsonb', default: [] },
  }

  static indexes = [
    { columns: ['industry', 'niche'], name: 'idx_biz_recipe_industry_niche' },
    { columns: ['source'] },
    { columns: ['code'], unique: true },
  ]
}
