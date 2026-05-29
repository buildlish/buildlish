import { logger } from '@buildlish/core'

/**
 * TemplateInstaller — materialises a `workflow_workflows` row from a
 * `workflow_templates` row, substituting `{{params.X}}` placeholders.
 *
 * Substitution rules:
 *   - Strings containing `{{params.NAME}}` get the param value inlined.
 *   - When the entire string IS `{{params.NAME}}`, the typed value is
 *     preserved (number stays number, array stays array).
 *   - Walks objects + arrays recursively. Other values pass through
 *     unchanged.
 *   - Unknown placeholders (param not provided, no default) error so
 *     the installer fails loudly rather than producing a half-baked
 *     workflow with literal `{{params.X}}` strings in it.
 */
export interface InstallOptions {
  workflowCode: string
  workflowName: string
  parameters?: Record<string, any>
}

export class TemplateInstaller {
  static async install(templateId: string, opts: InstallOptions): Promise<any> {
    const { WorkflowTemplate } = await import('../models/WorkflowTemplate.model')
    const { Workflow } = await import('../models/Workflow.model')

    const tmpl: any = await WorkflowTemplate.findById(templateId)
    if (!tmpl) throw new Error(`Template ${templateId} not found`)

    // Merge defaults under user-provided params
    const params = {
      ...(tmpl.defaultParameters || {}),
      ...(opts.parameters || {}),
    }

    // Strip internal wizard fields
    delete (params as any).workflowCode
    delete (params as any).workflowName

    // Validate required params
    const required: string[] = tmpl.parametersSchema?.required || []
    const missing = required.filter(k => params[k] === undefined || params[k] === null || params[k] === '')
    if (missing.length > 0) {
      throw new Error(`Missing required template parameters: ${missing.join(', ')}`)
    }

    const ctx = { params, template: { code: tmpl.code, name: tmpl.name, version: tmpl.version } }

    const nodes = substitute(tmpl.nodes || [], ctx)
    const edges = substitute(tmpl.edges || [], ctx)
    const triggerConfig = substitute(tmpl.triggerConfig || {}, ctx)
    const settings = substitute(tmpl.settings || {}, ctx)

    const wf: any = await Workflow.create({
      name: opts.workflowName,
      code: opts.workflowCode,
      description: `Installed from template "${tmpl.name}" (v${tmpl.version})`,
      triggerType: tmpl.triggerType,
      triggerConfig,
      status: 'draft',
      nodes,
      edges,
      settings: { ...settings, installedFromTemplateId: tmpl.id, installedFromTemplateCode: tmpl.code, installParameters: params },
      tags: [...(tmpl.tags || []), 'from_template'],
    })

    await WorkflowTemplate.update(tmpl.id, {
      installCount: (tmpl.installCount || 0) + 1,
      lastInstalledAt: new Date().toISOString(),
    })

    logger.info(`[TemplateInstaller] Installed template "${tmpl.code}" as workflow "${wf.code}"`)
    return wf
  }

  /**
   * List templates filtered by industry + domain. Useful for the
   * "Browse templates" picker in the editor.
   */
  static async list(filter: { industry?: string; domain?: string; source?: string } = {}): Promise<any[]> {
    const { WorkflowTemplate } = await import('../models/WorkflowTemplate.model')
    const where: Record<string, any> = {}
    if (filter.industry) where.industry = filter.industry
    if (filter.domain) where.domain = filter.domain
    if (filter.source) where.source = filter.source
    const rows: any[] = await (WorkflowTemplate as any).findAll({
      where,
      orderBy: [{ field: 'industry', direction: 'asc' }, { field: 'domain', direction: 'asc' }],
      limit: 200,
    }).catch(() => [])
    return rows
  }
}

function substitute(value: any, ctx: { params: Record<string, any>; template: any }): any {
  if (value === null || value === undefined) return value
  if (typeof value === 'string') return substituteString(value, ctx)
  if (Array.isArray(value)) return value.map(v => substitute(v, ctx))
  if (typeof value === 'object') {
    const out: Record<string, any> = {}
    for (const [k, v] of Object.entries(value)) out[k] = substitute(v, ctx)
    return out
  }
  return value
}

// We only substitute `{{params.X}}` and `{{template.X}}` here. Other
// placeholders (`trigger.X`, `nodes.X.output.Y`, `record.X`, `$now`,
// etc.) are RUNTIME expressions evaluated by the workflow engine —
// they must pass through to the installed Workflow untouched.
const TEMPLATE_SCOPES = new Set(['params', 'template'])

function isTemplatePlaceholder(path: string): boolean {
  const root = path.split('.')[0]!
  return TEMPLATE_SCOPES.has(root)
}

function substituteString(str: string, ctx: { params: Record<string, any>; template: any }): any {
  // Full-string single placeholder — preserve type if it's ours
  const full = str.match(/^\{\{\s*([\w.]+)\s*\}\}$/)
  if (full && isTemplatePlaceholder(full[1]!)) {
    const v = resolvePath(full[1]!, ctx)
    if (v === undefined) throw new Error(`Unknown template placeholder: ${full[1]}`)
    return v
  }
  // Inline interpolation — only substitute the placeholders that
  // address `params.*` / `template.*`. Leave others as-is.
  return str.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, path) => {
    if (!isTemplatePlaceholder(path)) return match
    const v = resolvePath(path, ctx)
    if (v === undefined) throw new Error(`Unknown template placeholder: ${path}`)
    return String(v)
  })
}

function resolvePath(path: string, ctx: { params: Record<string, any>; template: any }): any {
  const parts = path.split('.')
  let cur: any = ctx
  for (const p of parts) {
    if (cur == null) return undefined
    cur = cur[p]
  }
  return cur
}
