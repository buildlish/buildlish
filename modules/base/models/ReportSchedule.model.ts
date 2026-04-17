import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'report_schedules',
  timestamps: true,
  softDelete: false,
  audit: true,
  acl: false,
  multiTenant: false
})
export class ReportSchedule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // What to generate
    reportTemplateId: { type: 'uuid', required: true, reference: { table: 'report_templates', field: 'id', onDelete: 'CASCADE' } },
    model: { type: 'string', required: true, length: 100 },  // Table name for the report
    format: {
      type: 'enum',
      enumName: 'report_schedule_format_enum',
      enum: ['pdf', 'xlsx', 'csv'],
      default: 'pdf',
      required: true,
    },

    // Filter: domain expression to select records
    domain: { type: 'json' },
    // Additional params passed to the report engine
    params: { type: 'json' },

    // Schedule (cron expression)
    schedule: { type: 'string', required: true, length: 100 },

    // Delivery
    deliveryMethod: {
      type: 'enum',
      enumName: 'report_delivery_method_enum',
      enum: ['email', 'store'],
      default: 'email',
      required: true,
    },
    // JSON array of email addresses or user IDs
    recipients: { type: 'json', required: true },
    emailSubject: { type: 'string', length: 500 },
    emailBody: { type: 'text' },

    // Control
    enabled: { type: 'boolean', default: true },
    startDate: { type: 'date' },
    endDate: { type: 'date' },

    // Stats
    lastRunAt: { type: 'timestamptz' },
    lastStatus: {
      type: 'enum',
      enumName: 'report_schedule_status_enum',
      enum: ['success', 'failed', 'running', 'never_run'],
      default: 'never_run',
    },
    lastError: { type: 'text' },
    runCount: { type: 'integer', default: 0 },
    failCount: { type: 'integer', default: 0 },

    // Ownership
    companyId: { type: 'uuid' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['enabled'] },
    { columns: ['reportTemplateId'] },
  ]

  static actions = {
    run_now: {
      string: 'Run Now',
      confirm: 'Generate and deliver this report now?',
      multi: false,
      icon: 'play',
    },
    toggle_enabled: {
      string: 'Toggle Enabled',
      multi: true,
      icon: 'toggle-left',
    },
  }

  static async run_now(ids: string[]): Promise<{ message: string }> {
    const { ReportScheduleService } = await import('../src/services/ReportScheduleService')
    const schedule = await ReportSchedule.findById(ids[0]) as any
    if (!schedule) throw new Error('Schedule not found')
    await ReportScheduleService.executeSchedule(schedule)
    return { message: `Report "${schedule.name}" generated and delivered` }
  }

  static async toggle_enabled(ids: string[]): Promise<{ message: string }> {
    let toggled = 0
    for (const id of ids) {
      const s = await ReportSchedule.findById(id) as any
      if (s) {
        await ReportSchedule.update(id, { enabled: !s.enabled })
        toggled++
      }
    }
    return { message: `Toggled ${toggled} schedule(s)` }
  }
}
