import { BaseModel, Model } from '@buildlish/core'

/**
 * BusinessTemplate — a vertical recipe for provisioning a workspace.
 *
 * A template captures everything a customer needs to start running
 * their business on Buildlish:
 *
 *   • `modules` — which modules to enable (CRM, accounting, etc.)
 *   • `seedData` — canonical rows per model (chart of accounts for
 *                   a car dealer, menu items for a cafe, lost-reason
 *                   codes for a law firm)
 *   • `skills` — AI skills to install + attach to the graph
 *   • `knowledgeEntries` — seed wiki entries / playbooks / SOPs
 *   • `views` — pre-built dashboards + custom views
 *   • `workflows` — industry-specific approval flows
 *   • `agentConfig` — pre-configured AI agents (route → skill map)
 *
 * Authoring sources:
 *   • Hand-curated `data/templates/<vertical>.json` shipped with
 *     the module — the built-in starter set.
 *   • Yahya-authored via the `template.author` skill — the agent
 *     describes a business in conversation, the skill packages
 *     the workspace's current state (or a generated plan) into a
 *     new BusinessTemplate row.
 *   • Customer-exported — `TemplatePackager.export()` snapshots a
 *     mature workspace into a template that can be shared/sold.
 *
 * Installation is one-shot: TemplateInstaller reads this row +
 * provisions a workspace from it. Idempotent on (templateId,
 * tenantId) — re-running a template on the same tenant is a no-op
 * for already-installed pieces.
 */
@Model({
  tableName: 'business_templates',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  ai: {
    description: 'A vertical recipe for provisioning a workspace.',
    module: 'templates',
    nameField: 'name',
    summaryFields: ['vertical', 'status', 'authorRef', 'installCount'],
  },
})
export class BusinessTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** URL-safe code — e.g. 'cars_dealership', 'cafe', 'law_firm'. */
    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 200, required: true },
    summary: { type: 'text' },

    /** Industry/vertical tag. Loose enum so Yahya can mint new ones
     *  ('vet_clinic', 'auto_repair', 'food_truck') without a
     *  schema change. */
    vertical: { type: 'string', length: 100 },

    /** Marketing copy + visual identity. */
    description: { type: 'text' },
    icon: { type: 'string', length: 50 },
    color: { type: 'string', length: 16 },
    coverImageUrl: { type: 'url' },

    /** Modules this template enables (codes). The installer fails
     *  fast if any required module isn't loaded — easier to debug
     *  than partial installs. */
    modules: { type: 'array', arrayType: 'string' },

    /**
     * Seed data per model. Shape:
     *   { "<model_table>": [ { ...row }, ... ], ... }
     * Records insert with multi-tenant scope; primary keys are
     * regenerated so the same template can install for many tenants.
     */
    seedData: { type: 'jsonb' },

    /** Skills to install (ai_skills rows). Each: {
     *    code, name, description, systemPrompt, tools,
     *    attachedNodes, ...
     *  } — same shape as the AiSkill row.
     */
    skills: { type: 'jsonb' },

    /** Knowledge module entries (free-form notes, strategies,
     *  playbooks). Shape:
     *    { entries:[{title,body,category,tags}],
     *      playbooks:[{name,steps}],
     *      strategies:[{...}] } */
    knowledgeEntries: { type: 'jsonb' },

    /** Custom views to install. Each: { model, type, name,
     *  layoutJson }. Reuses the existing views auto-loader on
     *  insert. */
    views: { type: 'jsonb' },

    /** Workflows / state-machines to install on existing models.
     *  Each: { model, field, states, transitions }. */
    workflows: { type: 'jsonb' },

    /** Pre-configured agents — typically one row per ai_agents +
     *  any AiPolicy reactions the template wants armed. */
    agentConfig: { type: 'jsonb' },

    /** Lifecycle. `published` templates appear in the wizard;
     *  drafts only show in the template authoring view. */
    status: {
      type: 'enum',
      enumName: 'business_template_status',
      enum: ['draft', 'published', 'deprecated'],
      default: 'draft',
    },

    /** Provenance — 'system' (shipped with module), 'agent_yahya'
     *  (AI-authored), 'user_<id>' (operator-authored),
     *  'tenant_<id>' (exported from a customer workspace). */
    authorRef: { type: 'string', length: 100 },

    /** Cached counter — bumps on every successful install. Used
     *  to sort the template gallery by popularity. */
    installCount: { type: 'integer', default: 0 },

    /** Latest version semver. Bumps when the template's content
     *  meaningfully changes (e.g. new module added, seed corrected). */
    version: { type: 'string', length: 20, default: '1.0.0' },

    /** Free-form tags for search + filtering ('saas','retail',
     *  'food','b2b','b2c',...). */
    tags: { type: 'array', arrayType: 'string' },

    /** Estimated install time in seconds (for the wizard's
     *  progress bar). Filled by the installer's first run. */
    estimatedInstallSeconds: { type: 'integer' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['vertical'] },
    { columns: ['status'] },
    { columns: ['authorRef'] },
    { columns: ['installCount'] },
  ]
}
