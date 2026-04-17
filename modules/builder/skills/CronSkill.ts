import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

/**
 * CronSkill — Generate cron job data files for scheduled tasks.
 *
 * Cron jobs are seeded as records in the `cron_jobs` table. The cron service
 * calls POST /api/v1/{targetModel}/action/{targetAction} on schedule.
 * Each cron job references a server action (static method) on a model.
 */
export class CronSkill extends BaseSkill {
  readonly name = 'generate_crons'
  readonly description = `Generate scheduled cron job definitions for a Buildlish module. Cron jobs are seeded into the cron_jobs table and executed by the cron service on a schedule.

Each cron calls a server action (static method) on a model via POST /api/v1/{targetModel}/action/{targetAction}.

Schedule uses standard cron syntax: "0 2 * * *" = daily at 2am, "*/15 * * * *" = every 15 min, "0 0 * * 0" = weekly Sunday midnight.

Example: { name: "CRM: Archive Stale Leads", code: "crm_archive_stale_leads", schedule: "0 2 * * *", targetModel: "crm_leads", targetAction: "actionArchiveStaleLeads", enabled: true }`

  readonly inputSchema = {
    type: 'object',
    properties: {
      moduleCode: { type: 'string', description: 'Module code (e.g., "crm")' },
      crons: {
        type: 'array',
        description: 'Array of cron job definitions',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Human-readable job name (e.g., "CRM: Archive Stale Leads")' },
            code: { type: 'string', description: 'Unique job code (e.g., "crm_archive_stale_leads")' },
            description: { type: 'string', description: 'What this cron does' },
            schedule: { type: 'string', description: 'Cron expression (e.g., "0 2 * * *" for daily at 2am)' },
            targetModel: { type: 'string', description: 'Table name of the model (e.g., "crm_leads")' },
            targetAction: { type: 'string', description: 'Static method name on model (e.g., "actionArchiveStaleLeads")' },
            enabled: { type: 'boolean', description: 'Whether job is active (default: true)', default: true },
            priority: { type: 'integer', description: 'Execution priority. Lower = runs first. Default: 10', default: 10 },
            timeout: { type: 'integer', description: 'Max execution time in ms. Default: 60000', default: 60000 },
            maxRetries: { type: 'integer', description: 'Max retry attempts. Default: 2', default: 2 },
          },
          required: ['name', 'code', 'schedule', 'targetModel', 'targetAction'],
        },
      },
    },
    required: ['moduleCode', 'crons'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { moduleCode, crons } = input

    const errors = this.validate(input)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Cron validation failed:\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    // Auto-fix defaults
    for (const c of crons) {
      if (c.enabled === undefined) c.enabled = true
      if (!c.priority) c.priority = 10
      if (!c.timeout) c.timeout = 60000
      if (!c.maxRetries) c.maxRetries = 2
      if (!c.description) c.description = c.name
    }

    const code = this.generateCronCode(crons)
    const filePath = 'data/crons.ts'

    return {
      success: true,
      artifacts: [{
        type: 'data',
        name: 'crons.ts',
        filePath,
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        dataFiles: [...context.dataFiles, filePath],
        crons: crons.map((c: any) => ({
          code: c.code,
          schedule: c.schedule,
          targetModel: c.targetModel,
          targetAction: c.targetAction,
        })),
      },
      message: `Generated ${crons.length} cron job(s) for ${moduleCode} → ${filePath}.`,
    }
  }

  private validate(input: Record<string, any>): string[] {
    const errors: string[] = []

    if (!input.moduleCode) errors.push('- moduleCode is required')
    if (!input.crons || !Array.isArray(input.crons) || input.crons.length === 0) {
      errors.push('- crons must be a non-empty array')
      return errors
    }

    const codes = new Set<string>()
    const cronRegex = /^(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)$/

    for (let i = 0; i < input.crons.length; i++) {
      const c = input.crons[i]

      if (!c.name) errors.push(`- Cron ${i}: missing "name"`)
      if (!c.code) errors.push(`- Cron ${i}: missing "code"`)
      if (!c.schedule) {
        errors.push(`- Cron ${i}: missing "schedule" (cron expression)`)
      } else if (!cronRegex.test(c.schedule.trim())) {
        errors.push(`- Cron ${i}: invalid schedule "${c.schedule}" — must be a valid 5-part cron expression`)
      }
      if (!c.targetModel) errors.push(`- Cron ${i}: missing "targetModel" (table name)`)
      if (!c.targetAction) {
        errors.push(`- Cron ${i}: missing "targetAction" (method name)`)
      } else if (!c.targetAction.startsWith('action')) {
        errors.push(`- Cron ${i}: targetAction "${c.targetAction}" should start with "action" (convention)`)
      }

      if (c.code) {
        if (codes.has(c.code)) errors.push(`- Duplicate cron code "${c.code}"`)
        codes.add(c.code)
      }
    }

    return errors
  }

  private generateCronCode(crons: any[]): string {
    const lines: string[] = []

    lines.push(`export default {`)
    lines.push(`  model: 'cron_jobs',`)
    lines.push(`  noupdate: true,`)
    lines.push(`  records: [`)

    for (const c of crons) {
      lines.push(`    {`)
      lines.push(`      xmlid: '${c.code}',`)
      lines.push(`      name: '${this.escape(c.name)}',`)
      lines.push(`      code: '${c.code}',`)
      lines.push(`      description: '${this.escape(c.description || c.name)}',`)
      lines.push(`      schedule: '${c.schedule}',`)
      lines.push(`      jobType: 'server_action',`)
      lines.push(`      targetModel: '${c.targetModel}',`)
      lines.push(`      targetAction: '${c.targetAction}',`)
      lines.push(`      enabled: ${c.enabled},`)
      lines.push(`      priority: ${c.priority},`)
      lines.push(`      timeout: ${c.timeout},`)
      lines.push(`      maxRetries: ${c.maxRetries},`)
      lines.push(`    },`)
    }

    lines.push(`  ],`)
    lines.push(`}`)
    lines.push('')

    return lines.join('\n')
  }

  private escape(str: string): string {
    return str.replace(/'/g, "\\'")
  }
}
