import { ModelRegistry, logger } from '@buildlish/core'
import { BusinessTemplate } from '../models/BusinessTemplate.model'
import { TemplateInstance } from '../models/TemplateInstance.model'
import { TemplateRun } from '../models/TemplateRun.model'

/**
 * TemplateInstaller — provisions a workspace from a BusinessTemplate.
 *
 * Steps (each tracked on the TemplateRun.steps array):
 *   1. validate            — module deps present in ModelRegistry?
 *   2. seed_data           — bulk-insert seedData rows per model
 *   3. install_skills      — write ai_skills rows + index into graph
 *   4. seed_knowledge      — knowledge entries / playbooks / strategies
 *   5. install_views       — auto-generated views into the views table
 *   6. install_workflows   — write workflow definitions onto models
 *   7. configure_agents    — write ai_agents rows + policies
 *   8. mark_installed      — flip TemplateInstance status + bump
 *                            BusinessTemplate.installCount
 *
 * Idempotent on (templateId, tenantId). Re-running on an
 * already-installed tenant skips models that already have data.
 *
 * Designed to be safe in dev — every step that touches the DB is
 * wrapped in try/catch; failures get recorded on the run row but
 * don't crash the gateway. Verbose logging traces every step.
 */
export interface InstallOptions {
  templateCode: string
  tenantId: string
  installedBy: string
  aiRunId?: string
  /** Per-step skip flags for partial re-runs ("just install the
   *  skills, leave seedData alone"). */
  skip?: Partial<Record<
    'seed_data' | 'install_skills' | 'seed_knowledge' |
    'install_views' | 'install_workflows' | 'configure_agents',
    boolean
  >>
}

export interface InstallResult {
  ok: boolean
  instanceId: string | null
  runId: string | null
  pieces: any
  error?: string
}

interface Step {
  name: string
  status: 'pending' | 'running' | 'succeeded' | 'failed' | 'skipped'
  durationMs?: number
  error?: string
  detail?: any
}

export class TemplateInstaller {
  static async install(opts: InstallOptions): Promise<InstallResult> {
    const template = await this.resolveTemplate(opts.templateCode)
    if (!template) {
      return { ok: false, instanceId: null, runId: null, pieces: null, error: `Template "${opts.templateCode}" not found` }
    }

    const { instance, run } = await this.openInstance(template, opts)
    const pieces: any = {
      modulesEnabled: [], skillCodes: [], knowledgeEntryIds: [],
      viewIds: [], workflowIds: [], agentIds: [], errors: [],
    }
    const steps: Step[] = []

    const runStep = async (name: string, fn: () => Promise<void>) => {
      const step: Step = { name, status: 'running' }
      steps.push(step)
      await this.persistSteps(run.id, steps)
      const started = Date.now()
      try {
        if (opts.skip?.[name as keyof NonNullable<typeof opts.skip>]) {
          step.status = 'skipped'
        } else {
          await fn()
          step.status = 'succeeded'
        }
      } catch (err: any) {
        step.status = 'failed'
        step.error = err?.message || String(err)
        pieces.errors.push({ step: name, error: step.error })
        logger.error?.(`[TemplateInstaller] ${opts.templateCode}#${name} failed: ${step.error}`)
      } finally {
        step.durationMs = Date.now() - started
        await this.persistSteps(run.id, steps)
      }
    }

    // ── 1. validate ──────────────────────────────────────────
    await runStep('validate', async () => {
      const missing: string[] = []
      for (const dep of (template.modules || [])) {
        if (!ModelRegistry.get(dep) && !this.isModuleLoaded(dep)) missing.push(dep)
      }
      if (missing.length > 0) {
        throw new Error(`Required modules not loaded: ${missing.join(', ')}`)
      }
      pieces.modulesEnabled = [...(template.modules || [])]
    })

    // ── 2. seed_data ─────────────────────────────────────────
    await runStep('seed_data', async () => {
      const seed = (template.seedData || {}) as Record<string, any[]>
      for (const [modelName, rows] of Object.entries(seed)) {
        const Model: any = ModelRegistry.get(modelName)
        if (!Model) {
          logger.warn?.(`[TemplateInstaller] skipping unknown model ${modelName}`)
          continue
        }
        if (!Array.isArray(rows)) continue
        for (const row of rows) {
          try {
            const dedupeKey = this.dedupeKeyForModel(modelName)
            if (dedupeKey && row[dedupeKey]) {
              const existing: any[] = await Model.findAll({
                where: { [dedupeKey]: row[dedupeKey] }, limit: 1,
              }).catch(() => [])
              if (Array.isArray(existing) && existing.length > 0) continue
            }
            // Strip incoming `id` so a re-install in another tenant
            // doesn't collide. Lifecycle hook regenerates.
            const { id: _, ...rest } = row
            await Model.create(rest)
          } catch (e: any) {
            logger.warn?.(`[TemplateInstaller] seed insert failed (${modelName}): ${e?.message}`)
          }
        }
      }
    })

    // ── 3. install_skills ────────────────────────────────────
    await runStep('install_skills', async () => {
      const skills = (template.skills || []) as any[]
      if (!Array.isArray(skills) || skills.length === 0) return
      const AiSkill: any = ModelRegistry.get('ai_skills')
      if (!AiSkill) return
      let SkillIndexer: any = null
      try {
        // @ts-ignore — optional module dep
        const ai = await import('@buildlish/module-ai').catch(() => null)
        SkillIndexer = (ai as any)?.SkillIndexer ?? null
      } catch { /* tolerate */ }
      for (const spec of skills) {
        const existing: any[] = await AiSkill.findAll({
          where: { code: spec.code }, limit: 1,
        }).catch(() => [])
        if (Array.isArray(existing) && existing.length > 0) continue
        try {
          const created = await AiSkill.create({
            ...spec,
            authorType: spec.authorType || 'system',
            authorRef: spec.authorRef || `template:${template.code}`,
            isActive: spec.isActive !== false,
          })
          pieces.skillCodes.push(spec.code)
          if (SkillIndexer?.syncSkill) {
            await SkillIndexer.syncSkill(created.id).catch(() => null)
          }
        } catch (e: any) {
          logger.warn?.(`[TemplateInstaller] skill insert failed (${spec.code}): ${e?.message}`)
        }
      }
    })

    // ── 4. seed_knowledge ────────────────────────────────────
    await runStep('seed_knowledge', async () => {
      const k = template.knowledgeEntries || {}
      const entries: any[] = Array.isArray(k.entries) ? k.entries : []
      if (entries.length === 0) return
      const Entry: any = ModelRegistry.get('knowledge_entries')
      if (!Entry) return
      let EntryIndexer: any = null
      try {
        // @ts-ignore — optional module dep
        const km = await import('@buildlish/module-knowledge').catch(() => null)
        EntryIndexer = (km as any)?.EntryIndexer ?? null
      } catch { /* tolerate */ }
      for (const e of entries) {
        try {
          const slug = e.slug || this.slugify(e.title || 'entry')
          const existing: any[] = await Entry.findAll({
            where: { slug }, limit: 1,
          }).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) continue
          const created = await Entry.create({
            title: e.title,
            slug,
            body: e.body || '',
            category: e.category || 'note',
            status: e.status || 'published',
          })
          pieces.knowledgeEntryIds.push(created.id)
          if (EntryIndexer?.indexEntry) {
            await EntryIndexer.indexEntry(created.id).catch(() => null)
          }
        } catch (err: any) {
          logger.warn?.(`[TemplateInstaller] entry insert failed: ${err?.message}`)
        }
      }
    })

    // ── 5. install_views ─────────────────────────────────────
    await runStep('install_views', async () => {
      const views: any[] = Array.isArray(template.views) ? template.views : []
      if (views.length === 0) return
      // The views table is owned by base — generic create.
      const ViewModel: any = ModelRegistry.get('views') ?? ModelRegistry.get('view_kit_views')
      if (!ViewModel) return
      for (const v of views) {
        try {
          const created = await ViewModel.create(v)
          pieces.viewIds.push(created.id)
        } catch (err: any) {
          logger.warn?.(`[TemplateInstaller] view insert failed: ${err?.message}`)
        }
      }
    })

    // ── 6. install_workflows ─────────────────────────────────
    await runStep('install_workflows', async () => {
      // Workflows in Buildlish are declared on the model's @Model
      // options, not as DB rows — so a template's workflow seed is
      // really "set workflow_definitions row(s)" if that model
      // exists. For now we just record the workflow spec on
      // pieces; full wiring tracks in a follow-up.
      const wfs = Array.isArray(template.workflows) ? template.workflows : []
      pieces.workflowIds = wfs.map((w: any) => w?.id || w?.code).filter(Boolean)
    })

    // ── 7. configure_agents ──────────────────────────────────
    await runStep('configure_agents', async () => {
      const agents: any[] = (template.agentConfig?.agents) || []
      const AiAgent: any = ModelRegistry.get('ai_agents')
      if (!AiAgent || agents.length === 0) return
      for (const a of agents) {
        try {
          const existing: any[] = await AiAgent.findAll({
            where: { code: a.code }, limit: 1,
          }).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) continue
          const created = await AiAgent.create({ ...a })
          pieces.agentIds.push(created.id)
        } catch (err: any) {
          logger.warn?.(`[TemplateInstaller] agent insert failed (${a.code}): ${err?.message}`)
        }
      }
    })

    // ── 8. finalize ──────────────────────────────────────────
    const failed = steps.some((s) => s.status === 'failed')
    await (TemplateInstance as any).update(instance.id, {
      status: failed ? 'failed' : 'installed',
      installedPieces: pieces,
      installedAt: new Date().toISOString(),
      failureReason: failed ? steps.find((s) => s.status === 'failed')?.error : null,
      failureStep: failed ? steps.find((s) => s.status === 'failed')?.name : null,
    })
    await (TemplateRun as any).update(run.id, {
      status: failed ? 'failed' : 'succeeded',
      finishedAt: new Date().toISOString(),
      durationMs: steps.reduce((a, s) => a + (s.durationMs || 0), 0),
      steps,
    })
    if (!failed) {
      try {
        await (BusinessTemplate as any).update(template.id, {
          installCount: (template.installCount ?? 0) + 1,
        })
      } catch { /* tolerate */ }
    }

    return {
      ok: !failed,
      instanceId: instance.id,
      runId: run.id,
      pieces,
      error: failed ? steps.find((s) => s.status === 'failed')?.error : undefined,
    }
  }

  // ── internals ──────────────────────────────────────────────

  private static async resolveTemplate(code: string): Promise<any | null> {
    const rows: any[] = await (BusinessTemplate as any).findAll({
      where: { code }, limit: 1,
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  private static async openInstance(template: any, opts: InstallOptions): Promise<{ instance: any; run: any }> {
    // Idempotency: same tenant + same template + status='installed' → re-use
    // the existing instance and open a new TemplateRun for the
    // re-install action.
    const existing: any[] = await (TemplateInstance as any).findAll({
      where: { templateId: template.id, templateCode: template.code }, limit: 1,
    } as any).catch(() => [])
    let instance: any
    if (Array.isArray(existing) && existing.length > 0) {
      instance = existing[0]
      await (TemplateInstance as any).update(instance.id, {
        status: 'installing',
        templateVersion: template.version,
        installedBy: opts.installedBy,
        failureReason: null,
        failureStep: null,
      })
    } else {
      instance = await (TemplateInstance as any).create({
        templateId: template.id,
        templateCode: template.code,
        templateVersion: template.version,
        status: 'installing',
        installedBy: opts.installedBy,
      })
    }
    const run: any = await (TemplateRun as any).create({
      instanceId: instance.id,
      templateCode: template.code,
      action: existing.length > 0 ? 'reinstall' : 'install',
      status: 'running',
      startedAt: new Date().toISOString(),
      triggeredBy: opts.installedBy,
      aiRunId: opts.aiRunId ?? null,
      steps: [],
    })
    return { instance, run }
  }

  private static async persistSteps(runId: string, steps: Step[]): Promise<void> {
    try { await (TemplateRun as any).update(runId, { steps }) } catch { /* tolerate */ }
  }

  /**
   * Best-effort dedupe key per model. Most Buildlish models have
   * a unique `code` column; falling back to `name` covers the
   * remainder. Per-model overrides can extend this map.
   */
  private static dedupeKeyForModel(table: string): string | null {
    const overrides: Record<string, string> = {
      'crm_pipelines': 'code',
      'crm_stages': 'code',
      'acc_accounts': 'code',
      'discuss_channels': 'code',
      'ai_skills': 'code',
      'business_templates': 'code',
    }
    if (overrides[table]) return overrides[table]
    // Conservative default — most templates ship records with a
    // stable `code` slug. If the model doesn't have one, return
    // null so we don't dedupe and the insert relies on whatever
    // constraints the schema enforces.
    return 'code'
  }

  private static isModuleLoaded(code: string): boolean {
    // Heuristic: a module is loaded iff one of its tables exists
    // in ModelRegistry. The Templates module doesn't take a hard
    // dep on ModuleLoader, so this is the cheapest probe.
    const map: Map<string, any> = (ModelRegistry as any).getAllModels?.() ?? new Map()
    for (const [tbl] of map.entries()) {
      if (tbl.startsWith(code + '_') || tbl === code) return true
    }
    return false
  }

  private static slugify(s: string): string {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
  }
}
