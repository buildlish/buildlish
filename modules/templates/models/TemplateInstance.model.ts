import { BaseModel, Model } from '@buildlish/core'

/**
 * TemplateInstance — one row per (tenant, template) that's been
 * installed.
 *
 * The point: future template updates know what to migrate. If a
 * template ships v1.1 with a new model + skill, we can find every
 * TemplateInstance still on v1.0 and offer the operator a 1-click
 * upgrade — exactly like Odoo module updates.
 *
 * `installedPieces` records what landed: which modules got
 * enabled (was anything already on?), which skill codes were
 * inserted, which knowledge entries were seeded. So uninstall can
 * cleanly tear down ONLY the pieces this template added — never
 * touching whatever the tenant added on top.
 */
@Model({
  tableName: 'template_instances',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class TemplateInstance extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    templateId: {
      type: 'uuid',
      required: true,
      reference: { table: 'business_templates', onDelete: 'CASCADE' },
    },
    templateCode: { type: 'string', length: 100, required: true },
    templateVersion: { type: 'string', length: 20 },

    /** Status of THIS install. `installing` → `installed` → optionally
     *  `upgrading` / `uninstalled`. `failed` rows carry the error
     *  message + the step that broke. */
    status: {
      type: 'enum',
      enumName: 'template_instance_status',
      enum: ['installing', 'installed', 'failed', 'upgrading', 'uninstalled'],
      default: 'installing',
    },

    /** Detailed install record. Shape:
     *   {
     *     modulesEnabled: ['crm', 'discuss'],
     *     skillCodes: ['cars.lead_qualifier', ...],
     *     knowledgeEntries: [{title, id}, ...],
     *     viewIds: [...],
     *     workflowIds: [...],
     *     errors: [...]
     *   }
     * Uninstaller reads this to know exactly what to undo. */
    installedPieces: { type: 'jsonb' },

    /** Customisation diff — what the tenant ADDED on top of the
     *  template after install. Tracked so future re-installs /
     *  upgrades preserve customer work. */
    customisations: { type: 'jsonb' },

    /** Installer that ran this — `user_<id>` or `agent_yahya`. */
    installedBy: { type: 'string', length: 100 },
    installedAt: { type: 'datetime' },

    /** Last error if status='failed'. */
    failureReason: { type: 'text' },
    failureStep: { type: 'string', length: 100 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['templateId'] },
    { columns: ['templateCode'] },
    { columns: ['status'] },
  ]
}
