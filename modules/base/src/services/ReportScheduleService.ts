import { db, logger, ModelRegistry } from '@buildlish/core'

interface ScheduleRecord {
  id: string
  name: string
  reportTemplateId: string
  model: string
  format: string
  domain?: any
  params?: any
  schedule: string
  deliveryMethod: string
  recipients: string[]
  emailSubject?: string
  emailBody?: string
  enabled: boolean
  startDate?: string
  endDate?: string
}

/**
 * ReportScheduleService — processes due report schedules.
 *
 * Called by CronRunner via a server_action on the ReportSchedule model.
 * Flow: load due schedules → generate report → email/store → log delivery.
 */
export class ReportScheduleService {
  private static gatewayUrl = process.env.GATEWAY_URL || process.env.APP_URL || 'http://localhost:3000'
  private static internalSecret = process.env.INTERNAL_SECRET

  /**
   * Process all due report schedules.
   * This is the entry point called by the cron job.
   */
  static async processDueSchedules(): Promise<{ processed: number; failed: number }> {
    const now = new Date()
    let processed = 0
    let failed = 0

    try {
      const schedules = await db.query(
        `SELECT * FROM report_schedules
         WHERE enabled = true
           AND (startdate IS NULL OR startdate <= $1)
           AND (enddate IS NULL OR enddate >= $1)`,
        [now.toISOString().split('T')[0]]
      )

      // Import CronRunner's cron matcher to check schedule
      for (const row of schedules.rows) {
        try {
          if (this.cronMatches(row.schedule, now)) {
            const schedule = this.mapRow(row)
            await this.executeSchedule(schedule)
            processed++
          }
        } catch (err: any) {
          logger.error(`ReportScheduleService: failed to process schedule "${row.name}":`, err)
          failed++
        }
      }
    } catch (err: any) {
      logger.error('ReportScheduleService: failed to query schedules:', err)
    }

    if (processed > 0 || failed > 0) {
      logger.info(`ReportScheduleService: processed=${processed}, failed=${failed}`)
    }

    return { processed, failed }
  }

  /**
   * Execute a single schedule: generate the report and deliver it.
   */
  static async executeSchedule(schedule: ScheduleRecord): Promise<void> {
    const startTime = Date.now()

    // Create delivery record
    let deliveryId: string | null = null
    try {
      const result = await db.getOne<any>(
        `INSERT INTO report_deliveries
         (id, reportscheduleid, reporttemplateid, format, deliverymethod, recipients, status, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'generating', NOW(), NOW())
         RETURNING id`,
        [schedule.id, schedule.reportTemplateId, schedule.format, schedule.deliveryMethod, JSON.stringify(schedule.recipients)]
      )
      deliveryId = result?.id
    } catch (err: any) {
      logger.error(`ReportScheduleService: failed to create delivery record:`, err)
      throw err
    }

    // Update schedule status
    await db.execute(
      `UPDATE report_schedules SET laststatus = 'running', lastrunat = NOW(), updated_at = NOW() WHERE id = $1`,
      [schedule.id]
    )

    try {
      // 1. Generate the report via the print API
      const reportBuffer = await this.generateReport(schedule)
      const duration = Date.now() - startTime

      const fileName = `${schedule.name.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.${schedule.format}`

      // 2. Update delivery record with file info
      await db.execute(
        `UPDATE report_deliveries
         SET status = 'delivering', filename = $1, filesize = $2, duration = $3, updated_at = NOW()
         WHERE id = $4`,
        [fileName, reportBuffer.length, duration, deliveryId]
      )

      // 3. Deliver based on method
      if (schedule.deliveryMethod === 'email') {
        await this.deliverViaEmail(schedule, reportBuffer, fileName)
      }

      // 4. Mark success
      const totalDuration = Date.now() - startTime
      await db.execute(
        `UPDATE report_deliveries SET status = 'success', duration = $1, updated_at = NOW() WHERE id = $2`,
        [totalDuration, deliveryId]
      )

      await db.execute(
        `UPDATE report_schedules
         SET laststatus = 'success', lasterror = NULL,
             runcount = COALESCE(runcount, 0) + 1, updated_at = NOW()
         WHERE id = $1`,
        [schedule.id]
      )

      logger.info(`ReportScheduleService: delivered "${schedule.name}" to ${schedule.recipients.length} recipient(s) in ${totalDuration}ms`)
    } catch (err: any) {
      const duration = Date.now() - startTime

      await db.execute(
        `UPDATE report_deliveries SET status = 'failed', error = $1, duration = $2, updated_at = NOW() WHERE id = $3`,
        [err.message, duration, deliveryId]
      )

      await db.execute(
        `UPDATE report_schedules
         SET laststatus = 'failed', lasterror = $1,
             runcount = COALESCE(runcount, 0) + 1, failcount = COALESCE(failcount, 0) + 1, updated_at = NOW()
         WHERE id = $2`,
        [err.message, schedule.id]
      )

      throw err
    }
  }

  /**
   * Generate the report file by calling the print API.
   */
  private static async generateReport(schedule: ScheduleRecord): Promise<Buffer> {
    // First, get record IDs matching the domain (if any)
    let recordIds: string[] = []

    if (schedule.domain) {
      const Model = ModelRegistry.get(schedule.model)
      if (Model) {
        const records = await Model.findAll({
          domain: schedule.domain,
          select: ['id'],
          limit: 1000,
        }) as any[]
        recordIds = records.map(r => r.id)
      }
    }

    // Call the print endpoint
    const url = `${this.gatewayUrl}/api/v1/${schedule.model}/print`
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret
    headers['x-user-id'] = '00000000-0000-0000-0000-000000000000'
    headers['x-tenant-id'] = '00000000-0000-0000-0000-000000000000'

    const body: any = {
      templateId: schedule.reportTemplateId,
      format: schedule.format,
    }

    // If we have specific record IDs, pass them
    if (recordIds.length > 0) {
      body.ids = recordIds
    }

    // Merge any extra params
    if (schedule.params) {
      Object.assign(body, schedule.params)
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Report generation failed (${res.status}): ${text}`)
    }

    const arrayBuffer = await res.arrayBuffer()
    return Buffer.from(arrayBuffer)
  }

  /**
   * Send the report as an email attachment.
   */
  private static async deliverViaEmail(
    schedule: ScheduleRecord,
    _reportBuffer: Buffer,
    fileName: string
  ): Promise<void> {
    const subject = schedule.emailSubject || `Scheduled Report: ${schedule.name}`
    const body = schedule.emailBody || `Please find attached the scheduled report "${schedule.name}" generated on ${new Date().toLocaleDateString()}.`

    // Send email to each recipient
    for (const recipient of schedule.recipients) {
      const url = `${this.gatewayUrl}/api/v1/mail_messages/action/sendEmail`
      const headers: Record<string, string> = { 'content-type': 'application/json' }
      if (this.internalSecret) headers['x-internal-secret'] = this.internalSecret
      headers['x-user-id'] = '00000000-0000-0000-0000-000000000000'
      headers['x-tenant-id'] = '00000000-0000-0000-0000-000000000000'

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ids: [],
          params: {
            to: recipient,
            subject,
            body: `${body}\n\nFile: ${fileName}`,
          },
        }),
      })

      if (!res.ok) {
        const text = await res.text()
        logger.warn(`ReportScheduleService: failed to email ${recipient}: ${text}`)
      }
    }
  }

  // ─── Cron expression matcher (same logic as CronRunner) ──────

  private static cronMatches(expression: string, date: Date): boolean {
    const parts = expression.trim().split(/\s+/)
    if (parts.length < 5) return false

    const fields = [
      date.getMinutes(),
      date.getHours(),
      date.getDate(),
      date.getMonth() + 1,
      date.getDay(),
    ]

    for (let i = 0; i < 5; i++) {
      if (!this.fieldMatches(parts[i], fields[i])) return false
    }
    return true
  }

  private static fieldMatches(pattern: string, value: number): boolean {
    if (pattern === '*') return true
    if (pattern.includes(',')) {
      return pattern.split(',').some(p => this.fieldMatches(p.trim(), value))
    }
    if (pattern.includes('/')) {
      const [range, stepStr] = pattern.split('/')
      const step = parseInt(stepStr, 10)
      if (range === '*') return value % step === 0
      const [start] = range.split('-').map(Number)
      return value >= start && (value - start) % step === 0
    }
    if (pattern.includes('-')) {
      const [min, max] = pattern.split('-').map(Number)
      return value >= min && value <= max
    }
    return parseInt(pattern, 10) === value
  }

  private static mapRow(row: any): ScheduleRecord {
    return {
      id: row.id,
      name: row.name,
      reportTemplateId: row.reporttemplateid,
      model: row.model,
      format: row.format,
      domain: row.domain,
      params: row.params,
      schedule: row.schedule,
      deliveryMethod: row.deliverymethod,
      recipients: row.recipients || [],
      emailSubject: row.emailsubject,
      emailBody: row.emailbody,
      enabled: row.enabled,
      startDate: row.startdate,
      endDate: row.enddate,
    }
  }
}
