import { BaseModel, Model } from '@buildlish/core'

/**
 * ConfigurationPlan — what the consultant proposes to apply to the
 * tenant. The user reviews, edits, and approves it; TenantProvisioner
 * then executes it step-by-step.
 *
 * A plan is the materialised diff between "blank tenant" and "tenant
 * ready to use". It captures exactly which modules will be enabled,
 * which workflows installed, which localization values set — so the
 * user can audit, edit, and re-apply later.
 *
 * Plans are immutable once `status='applied'` — re-planning makes a
 * new plan that supersedes the prior one.
 */
@Model({
  tableName: 'configuration_plans',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class ConfigurationPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    businessProfileId: {
      type: 'uuid',
      required: true,
      reference: { table: 'business_profiles', field: 'id', onDelete: 'CASCADE' },
    },
    sessionId: {
      type: 'uuid',
      reference: { table: 'onboarding_sessions', field: 'id', onDelete: 'SET NULL' },
    },

    // Provenance — which recipe(s) the plan was built from
    sourceRecipeIds: { type: 'jsonb', default: [] },

    // ── Steps the provisioner will execute ────────────────────────
    // Each step has: { kind, params, status, error?, output? }
    // Kinds:
    //   enable_module          { code, reason }
    //   install_workflow       { templateCode, workflowCode, workflowName, parameters }
    //   set_setting            { module, category, key, value }
    //   apply_localization     { currency, vatRate, calendar, einvoicingScheme, textDirection, locale }
    //   surface_model          { model, viewId, menuLabel, menuParent }
    //   pin_report             { code, name, viewId }
    //   seed_sample_data       { model, records, noupdate }
    //   enroll_tour            { tourCode }
    //   send_notification      { userId, title, body }
    steps: { type: 'jsonb', default: [] },

    // Snapshot of profile at plan creation — for audit + replay
    profileSnapshot: { type: 'jsonb' },

    // Lifecycle
    status: {
      type: 'enum',
      enumName: 'config_plan_status_enum',
      enum: ['draft', 'reviewing', 'approved', 'applying', 'applied', 'failed', 'superseded', 'cancelled'],
      default: 'draft',
    },

    // Counters as the provisioner runs
    stepsTotal: { type: 'integer', default: 0 },
    stepsCompleted: { type: 'integer', default: 0 },
    stepsFailed: { type: 'integer', default: 0 },

    // Errors
    lastError: { type: 'text' },

    // Timing
    approvedAt: { type: 'datetime' },
    approvedByUserId: { type: 'uuid' },
    appliedAt: { type: 'datetime' },
    appliedDuration: { type: 'integer' }, // ms

    // Human-readable summary so the plan can be scanned without
    // expanding every step
    summary: { type: 'text' },
  }

  static indexes = [
    { columns: ['businessProfileId'] },
    { columns: ['status'] },
  ]

  static actions = {
    approve: { label: 'Approve & apply', method: 'action_approve', multi: false, states: ['draft', 'reviewing'] },
    cancel: { label: 'Cancel', method: 'action_cancel', multi: false, states: ['draft', 'reviewing', 'approved'] },
    replan: { label: 'Replan', method: 'action_replan', multi: false, states: ['applied', 'failed', 'superseded'] },
  }

  static async action_approve(ids: string[], params?: any): Promise<{ message: string }> {
    const { TenantProvisioner } = await import('../src/TenantProvisioner')
    const result = await TenantProvisioner.apply(ids[0]!, { approvedByUserId: params?.userId })
    return { message: `Plan applied: ${result.completed}/${result.total} steps succeeded` }
  }

  static async action_cancel(ids: string[]): Promise<{ message: string }> {
    await ConfigurationPlan.update(ids[0]!, { status: 'cancelled' })
    return { message: 'Plan cancelled' }
  }

  static async action_replan(ids: string[]): Promise<{ message: string; planId?: string }> {
    const { PlanGenerator } = await import('../src/PlanGenerator')
    const prior: any = await ConfigurationPlan.findById(ids[0]!)
    if (!prior) throw new Error('Prior plan not found')
    await ConfigurationPlan.update(prior.id, { status: 'superseded' })
    const next = await PlanGenerator.generate({ businessProfileId: prior.businessProfileId })
    return { message: 'Replanning complete', planId: next.id }
  }
}
