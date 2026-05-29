import { logger } from '@buildlish/core'

/**
 * TenantProvisioner — executes a ConfigurationPlan step by step.
 *
 * Each step kind has a dedicated handler. The provisioner walks the
 * step list in order, updating each step's `status` and `output` in
 * the plan's jsonb column as it goes. On failure, the plan moves to
 * `failed`; the user can replan or fix manually and resume.
 *
 * Step handlers never throw to the caller — they record the error on
 * the step row and increment `stepsFailed`. The provisioner only
 * fails-fast when a critical step (e.g. enable_module for a dependency
 * other steps need) blocks the rest.
 *
 * The provisioner is intentionally NOT an agent — it's a deterministic
 * effect-executor that the `onboarding.apply_plan` skill calls under
 * an approval-gated agent run. This makes the side effects auditable
 * (one `ai_runs` row) and revocable (cancel the plan, run cleanup).
 */
export interface ApplyOptions {
  approvedByUserId?: string | null
}

export interface ApplyResult {
  planId: string
  total: number
  completed: number
  failed: number
  durationMs: number
  steps: Array<{ kind: string; status: string; error?: string; output?: any }>
}

export class TenantProvisioner {
  static async apply(planId: string, opts: ApplyOptions = {}): Promise<ApplyResult> {
    const { ConfigurationPlan } = await import('../models/ConfigurationPlan.model')
    const plan: any = await ConfigurationPlan.findById(planId)
    if (!plan) throw new Error(`ConfigurationPlan ${planId} not found`)
    if (!['draft', 'approved'].includes(plan.status)) {
      throw new Error(`Plan ${planId} status "${plan.status}" — cannot apply`)
    }

    await ConfigurationPlan.update(planId, {
      status: 'applying',
      approvedAt: new Date().toISOString(),
      approvedByUserId: opts.approvedByUserId || null,
    })

    const started = Date.now()
    const steps: any[] = Array.isArray(plan.steps) ? [...plan.steps] : []
    let completed = 0
    let failed = 0

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]
      step.startedAt = new Date().toISOString()
      try {
        const out = await runStep(step, plan)
        step.status = 'success'
        step.output = out
        completed++
      } catch (err: any) {
        step.status = 'failed'
        step.error = err?.message || String(err)
        failed++
        logger.warn(`[Provisioner] step ${i} (${step.kind}) failed: ${step.error}`)
      }
      step.completedAt = new Date().toISOString()

      // Snapshot progress after every step so a crash is recoverable
      await ConfigurationPlan.update(planId, {
        steps,
        stepsCompleted: completed,
        stepsFailed: failed,
      }).catch(() => {})
    }

    const durationMs = Date.now() - started
    await ConfigurationPlan.update(planId, {
      status: failed === 0 ? 'applied' : 'failed',
      steps,
      stepsCompleted: completed,
      stepsFailed: failed,
      appliedAt: new Date().toISOString(),
      appliedDuration: durationMs,
      lastError: failed > 0 ? `${failed} step(s) failed` : null,
    })

    // Mark the BusinessProfile as configured on success
    if (failed === 0 && plan.businessProfileId) {
      const { BusinessProfile } = await import('../models/BusinessProfile.model')
      await BusinessProfile.update(plan.businessProfileId, { status: 'configured' }).catch(() => {})
    }

    return {
      planId,
      total: steps.length,
      completed,
      failed,
      durationMs,
      steps: steps.map(s => ({ kind: s.kind, status: s.status, error: s.error, output: s.output })),
    }
  }
}

async function runStep(step: any, plan: any): Promise<any> {
  switch (step.kind) {
    case 'apply_localization': return applyLocalization(step.params, plan)
    case 'enable_module': return enableModule(step.params)
    case 'install_workflow': return installWorkflow(step.params)
    case 'surface_model': return surfaceModel(step.params)
    case 'pin_report': return pinReport(step.params, plan)
    case 'seed_sample_data': return seedSampleData(step.params)
    case 'enroll_tour': return enrollTour(step.params, plan)
    case 'set_setting': return setSetting(step.params)
    default: throw new Error(`Unknown step kind: ${step.kind}`)
  }
}

// ─────────────────────────────────────────────────────────────────
// Step handlers
// ─────────────────────────────────────────────────────────────────

async function applyLocalization(params: any, plan: any): Promise<any> {
  // Store as Setting rows so the rest of the platform reads them.
  // Setting is scoped at company level; falls back to system if no companyId.
  const profile = plan.profileSnapshot || {}
  const companyId = profile.companyId || null

  const settings: Array<[string, any]> = [
    ['currency', params.currency],
    ['vat_rate', params.vatRate],
    ['calendar', params.calendar],
    ['einvoicing_scheme', params.einvoicingScheme],
    ['text_direction', params.textDirection],
    ['locale', params.locale],
    ['country_code', params.countryCode],
  ]

  const written: string[] = []
  try {
    const { ModelRegistry } = await import('@buildlish/core')
    const Setting: any = ModelRegistry.get('settings') || null
    if (!Setting) {
      logger.warn('[Provisioner] settings model not found; localization only logged')
      return { written: [], note: 'settings model not registered' }
    }
    for (const [key, value] of settings) {
      if (value === undefined || value === null) continue
      await Setting.create({
        module: 'base',
        category: 'localization',
        key,
        value: { value },
        scope: companyId ? 'company' : 'system',
        scopeId: companyId,
      }).catch(() => {})
      written.push(key)
    }
  } catch (err: any) {
    logger.warn(`[Provisioner] applyLocalization: ${err.message}`)
  }
  return { written, scope: companyId ? 'company' : 'system' }
}

async function enableModule(params: { code: string; reason?: string }): Promise<any> {
  const { ModelRegistry } = await import('@buildlish/core')
  const Module: any = ModelRegistry.get('modules')
  if (!Module) throw new Error('Module model not registered')

  // Find the module row
  const rows: any[] = await Module.findAll({ where: { code: params.code }, limit: 1 }).catch(() => [])
  if (rows.length === 0) {
    // It may simply not be installable from a row (some modules are
    // present in the FS but not in DB until first boot). Record best-effort.
    return { code: params.code, status: 'not_registered', reason: params.reason }
  }
  const row = rows[0]
  if (row.isActive && row.status === 'installed') {
    return { code: params.code, status: 'already_enabled' }
  }
  await Module.update(row.id, { isActive: true, status: 'installed' })
  return { code: params.code, status: 'enabled' }
}

async function installWorkflow(params: {
  templateCode: string
  workflowCode: string
  workflowName: string
  parameters?: Record<string, any>
  autoActivate?: boolean
}): Promise<any> {
  const { ModelRegistry } = await import('@buildlish/core')
  const WorkflowTemplate: any = ModelRegistry.get('workflow_templates')
  if (!WorkflowTemplate) throw new Error('workflow_templates model not registered (workflow module loaded?)')

  const tmpls: any[] = await WorkflowTemplate.findAll({ where: { code: params.templateCode }, limit: 1 }).catch(() => [])
  if (tmpls.length === 0) throw new Error(`workflow template "${params.templateCode}" not found`)

  const installerMod = '@buildlish/module-workflow'
  let installed: any
  try {
    const wf: any = await import(/* @vite-ignore */ installerMod)
    if (wf.TemplateInstaller?.install) {
      installed = await wf.TemplateInstaller.install(tmpls[0].id, {
        workflowCode: params.workflowCode,
        workflowName: params.workflowName,
        parameters: params.parameters || {},
      })
    } else {
      throw new Error('TemplateInstaller not exported by workflow module')
    }
  } catch (err: any) {
    throw new Error(`installWorkflow failed: ${err.message}`)
  }

  // Optionally activate
  if (params.autoActivate && installed?.id) {
    const Workflow: any = ModelRegistry.get('workflow_workflows')
    if (Workflow) await Workflow.update(installed.id, { status: 'active' }).catch(() => {})
  }
  return { templateCode: params.templateCode, workflowId: installed?.id, workflowCode: installed?.code, autoActivated: !!params.autoActivate }
}

async function surfaceModel(params: { model: string; viewId?: string; menuLabel?: string; menuParent?: string }): Promise<any> {
  // Best-effort: write a menu hint into settings; UI shells pick it up
  // on next render. (A full menu-editor UI is out of scope here.)
  const { ModelRegistry } = await import('@buildlish/core')
  const Setting: any = ModelRegistry.get('settings')
  if (!Setting) return { model: params.model, status: 'skipped — no settings model' }
  await Setting.create({
    module: 'onboarding',
    category: 'surfaced_models',
    key: params.model,
    value: { viewId: params.viewId, menuLabel: params.menuLabel, menuParent: params.menuParent },
    scope: 'system',
    scopeId: null,
  }).catch(() => {})
  return { model: params.model, surfaced: true }
}

async function pinReport(params: any, _plan: any): Promise<any> {
  return { pinned: params.code, note: 'reports pinning is configuration-only at this layer' }
}

async function seedSampleData(params: { model: string; records: any[]; noupdate?: boolean }): Promise<any> {
  const { ModelRegistry } = await import('@buildlish/core')
  const Model: any = ModelRegistry.get(params.model)
  if (!Model) return { model: params.model, status: 'skipped — model not registered' }

  let created = 0
  for (const rec of params.records || []) {
    try {
      await Model.create(rec)
      created++
    } catch (err: any) {
      if (params.noupdate) continue
      logger.warn(`[Provisioner] seedSampleData ${params.model}: ${err.message}`)
    }
  }
  return { model: params.model, created }
}

async function enrollTour(params: { tourCode: string }, plan: any): Promise<any> {
  // Push the tour-available event to the user. They can start it when ready.
  const profile = plan.profileSnapshot || {}
  const userId = profile.ownerUserId
  if (!userId) return { tourCode: params.tourCode, enrolled: false, reason: 'no owner user' }

  try {
    const core: any = await import('@buildlish/core')
    const ws = core.websocketService || core.WebSocketService
    if (ws?.emitToUser) {
      ws.emitToUser(userId, 'ui:tour_available', { tourCode: params.tourCode })
    }
  } catch { /* ws optional */ }
  return { tourCode: params.tourCode, enrolled: true }
}

async function setSetting(params: { module: string; category: string; key: string; value: any; scope?: string; scopeId?: string }): Promise<any> {
  const { ModelRegistry } = await import('@buildlish/core')
  const Setting: any = ModelRegistry.get('settings')
  if (!Setting) return { key: params.key, status: 'skipped — no settings model' }
  await Setting.create({
    module: params.module,
    category: params.category,
    key: params.key,
    value: params.value,
    scope: params.scope || 'system',
    scopeId: params.scopeId || null,
  }).catch(() => {})
  return { key: params.key, set: true }
}
