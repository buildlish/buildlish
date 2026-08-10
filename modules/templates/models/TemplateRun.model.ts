import { BaseModel, Model } from '@buildlish/core'

/**
 * TemplateRun — one row per install/uninstall/upgrade execution.
 *
 * Distinct from TemplateInstance: instance is the LATEST state per
 * (tenant, template); run is the history. Lets us:
 *   • Show "this template took 47s to install" timelines
 *   • Diagnose retries — see which step failed last time
 *   • Charge install-time if the template is a paid offering
 *
 * Steps are recorded as a JSON array so the UI can render a
 * progress checklist. Each step: { name, status, durationMs,
 * error? }. The TemplateInstaller appends to this array as it goes.
 */
@Model({
  tableName: 'template_runs',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class TemplateRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    instanceId: {
      type: 'uuid',
      reference: { table: 'template_instances', onDelete: 'CASCADE' },
    },
    templateCode: { type: 'string', length: 100, required: true },

    action: {
      type: 'enum',
      enumName: 'template_run_action',
      enum: ['install', 'uninstall', 'upgrade', 'reinstall'],
      required: true,
    },

    status: {
      type: 'enum',
      enumName: 'template_run_status',
      enum: ['queued', 'running', 'succeeded', 'failed', 'cancelled'],
      default: 'queued',
    },

    startedAt: { type: 'datetime' },
    finishedAt: { type: 'datetime' },
    durationMs: { type: 'integer' },

    /** Steps array — see service notes for shape. */
    steps: { type: 'jsonb' },

    /** AiRun id when run was kicked by an agent skill. */
    aiRunId: { type: 'uuid' },

    triggeredBy: { type: 'string', length: 100 },

    failureReason: { type: 'text' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['instanceId'] },
    { columns: ['templateCode'] },
    { columns: ['action'] },
    { columns: ['status'] },
  ]
}
