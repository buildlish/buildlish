import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { SiteExporter } from '../../services/SiteExporter'

/**
 * export_site — queue a Next.js export job for a project and return the
 * job id so the caller can poll for completion.
 */
export default class ExportSiteSkill extends BaseSkill {
  readonly name = 'website.export_site'
  readonly description = 'Export a project as a standalone Next.js project. Returns a job id for polling.'

  readonly requiresApproval = true

  readonly inputSchema = {
    type: 'object',
    required: ['projectId'],
    properties: {
      projectId: { type: 'string' },
      exportType: { type: 'string', enum: ['nextjs', 'static_html'], default: 'nextjs' },
      options: { type: 'object' },
    },
  }

  async execute(input: Record<string, any>, context: SkillContext): Promise<SkillResult> {
    const job = await SiteExporter.queue({
      projectId: input.projectId,
      exportType: input.exportType ?? 'nextjs',
      userId: context.userId,
      options: input.options,
    })
    return {
      success: true,
      message: `Queued export job ${job.id}`,
      output: { jobId: job.id, status: job.status, queueJobRunId: job.queueJobRunId },
    }
  }
}
