import { BaseModel, Model } from '@buildlish/core'

/**
 * Persona — a tenant-defined audience. Each row says "when a logged-in
 * user matches these criteria, render them inside this shell with this
 * default route, optionally on this dedicated subdomain."
 *
 * See modules/personas/DESIGN.md for the architecture rationale and how
 * personas resolve at runtime across UI, menus, view overrides, API
 * field shape, and record-rule scope.
 *
 * Nothing here is hardcoded — even the bootstrap "Owner" persona is
 * inserted by seed() only when zero personas exist on a fresh install.
 */
@Model({
  tableName: 'personas',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Persona extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    code: {
      type: 'string', required: true, length: 80,
      help: 'Stable identifier referenced by menus, the component registry, and the shell registry. Unique per tenant.',
    },
    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ── Cascade ──
    parentCode: {
      type: 'string', length: 80,
      help: 'Optional parent persona code. This persona inherits view overrides and match rules from the parent chain; child wins per-key.',
    },

    // ── Match rules ── (Buildlish Domain expression evaluated by DomainEngine)
    matchRules: {
      type: 'jsonb', required: true, default: '[]',
      help: "Domain expression over the user_context projection. e.g. [['user.type','=','customer']]. Empty = match everyone (catch-all).",
    },

    // ── Shell ──
    shellCode: {
      type: 'string', required: true, length: 80,
      help: 'Looks up a React shell from PersonaShellRegistry at frontend boot. If no shell is registered under this code, the user lands in the diagnostic shell.',
    },
    defaultRoute: {
      type: 'string', length: 200, default: '/',
      help: 'Where the user lands after login.',
    },

    // ── Optional dedicated hosting ──
    subdomain: {
      type: 'string', length: 80,
      help: "Optional. If set, '{subdomain}.{tenant}.buildlish.com' force-binds this persona regardless of the visitor's normally-resolved persona. Per-request, not per-session.",
    },

    // ── Resolution ──
    priority: {
      type: 'integer', default: 100,
      help: 'Lower = checked first. Ties broken by code lexicographically.',
    },
    isActive: { type: 'boolean', default: true, index: true },

    // ── Visual identity ──
    // Used by the shell switcher / persona dropdown. Optional — falls
    // back to the shell's own icon/color when null.
    icon: { type: 'string', length: 60, help: 'Lucide icon name (e.g. "panel-left").' },
    color: { type: 'string', length: 20, help: 'Hex / CSS color used as accent in shell switcher.' },

    // ── Soft fields ──
    metadata: { type: 'jsonb', help: 'Branding, theme overrides, per-persona feature flags.' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['parentCode'] },
    { columns: ['priority'] },
    { columns: ['subdomain'] },
    { columns: ['shellCode'] },
  ]
}
