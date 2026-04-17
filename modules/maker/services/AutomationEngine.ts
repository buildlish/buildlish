import { logger, ModelRegistry } from '@buildlish/core'
import { MakerAutomation } from '../models/MakerAutomation.model'

interface AutomationRecord {
  id: string
  name: string
  model: string
  trigger: string
  triggerFields: string[] | null
  conditionDomain: any[] | null
  actions: any[]
  cronExpression: string | null
  isActive: boolean
  sequence: number
}

/**
 * AutomationEngine — Hooks into model lifecycle events and executes
 * automations defined via the Maker module.
 *
 * Architecture:
 * - On startup, loads all active automations grouped by model + trigger
 * - Registers lifecycle hooks on target models (afterCreate, afterUpdate, afterDelete)
 * - When a hook fires, checks condition domain, then executes action chain
 * - For on_time triggers, integrates with the cron module
 */
export class AutomationEngine {
  private static automations = new Map<string, AutomationRecord[]>()
  private static initialized = false
  private static CACHE_TTL = 60_000
  private static cacheExpiry = 0

  /**
   * Initialize the automation engine — load automations and install hooks.
   */
  static async initialize(): Promise<void> {
    if (this.initialized) return

    await this.reload()
    this.initialized = true
    logger.info(`[AutomationEngine] Initialized with ${this.automations.size} model hook(s)`)
  }

  /**
   * Reload all active automations from the database.
   */
  static async reload(): Promise<void> {
    try {
      const result = await MakerAutomation.findAll<any>({
        where: { isActive: true },
        orderBy: [{ field: 'sequence', direction: 'asc' }],
      })

      const records: AutomationRecord[] = (result.data || result || []).map((r: any) => ({
        id: r.id,
        name: r.name,
        model: r.model,
        trigger: r.trigger,
        triggerFields: r.triggerFields || null,
        conditionDomain: r.conditionDomain || null,
        actions: r.actions || [],
        cronExpression: r.cronExpression || null,
        isActive: r.isActive,
        sequence: r.sequence || 10,
      }))

      // Group by "model:trigger" key
      this.automations.clear()
      for (const rec of records) {
        const key = `${rec.model}:${rec.trigger}`
        const list = this.automations.get(key) || []
        list.push(rec)
        this.automations.set(key, list)
      }

      this.cacheExpiry = Date.now() + this.CACHE_TTL
    } catch (err: any) {
      if (err.message?.includes('does not exist')) {
        // Table not yet created
        return
      }
      logger.error(`[AutomationEngine] Failed to load automations: ${err.message}`)
    }
  }

  /**
   * Fire automations for a given model event.
   * Called from model lifecycle hooks.
   */
  static async fire(
    trigger: 'on_create' | 'on_update' | 'on_delete' | 'on_field_change',
    tableName: string,
    record: Record<string, any>,
    options?: { changedFields?: string[]; oldValues?: Record<string, any> }
  ): Promise<void> {
    // Refresh cache if expired
    if (Date.now() > this.cacheExpiry) {
      await this.reload()
    }

    const key = `${tableName}:${trigger}`
    const automations = this.automations.get(key) || []

    if (automations.length === 0) return

    for (const automation of automations) {
      try {
        // For on_field_change, check if any watched fields actually changed
        if (trigger === 'on_field_change' && automation.triggerFields?.length) {
          const changed = options?.changedFields || []
          const hasMatch = automation.triggerFields.some((f: string) => changed.includes(f))
          if (!hasMatch) continue
        }

        // Evaluate condition domain against the record
        if (automation.conditionDomain && automation.conditionDomain.length > 0) {
          const matches = this.evaluateDomain(automation.conditionDomain, record)
          if (!matches) continue
        }

        // Execute all actions in sequence
        logger.debug(`[AutomationEngine] Firing "${automation.name}" on ${tableName}`)
        await this.executeActions(automation.actions, record, tableName)
      } catch (err: any) {
        logger.error(`[AutomationEngine] Automation "${automation.name}" failed: ${err.message}`)
      }
    }
  }

  /**
   * Execute an array of automation actions.
   */
  private static async executeActions(
    actions: any[],
    record: Record<string, any>,
    tableName: string
  ): Promise<void> {
    for (const action of actions) {
      try {
        switch (action.type) {
          case 'update_field':
            await this.actionUpdateField(tableName, record, action)
            break
          case 'create_record':
            await this.actionCreateRecord(action, record)
            break
          case 'send_notification':
            await this.actionSendNotification(action, record)
            break
          case 'webhook':
            await this.actionWebhook(action, record)
            break
          case 'execute_action':
            await this.actionExecuteServerAction(action, record)
            break
          default:
            logger.warn(`[AutomationEngine] Unknown action type: ${action.type}`)
        }
      } catch (err: any) {
        logger.error(`[AutomationEngine] Action ${action.type} failed: ${err.message}`)
        // Continue with remaining actions — don't let one failure block the rest
      }
    }
  }

  // ─── Action Executors ────────────────────────────────────────

  private static async actionUpdateField(
    tableName: string,
    record: Record<string, any>,
    action: { field: string; value: any }
  ): Promise<void> {
    const Model = ModelRegistry.get(tableName)
    if (!Model || !record.id) return

    // Resolve template values like {{fieldName}} in value
    const resolvedValue = this.resolveTemplate(action.value, record)
    await (Model as any).update(record.id, { [action.field]: resolvedValue })
  }

  private static async actionCreateRecord(
    action: { model: string; data: Record<string, any> },
    sourceRecord: Record<string, any>
  ): Promise<void> {
    const Model = ModelRegistry.get(action.model)
    if (!Model) {
      logger.warn(`[AutomationEngine] Model "${action.model}" not found for create_record`)
      return
    }

    // Resolve template values in data
    const resolvedData: Record<string, any> = {}
    for (const [key, value] of Object.entries(action.data || {})) {
      resolvedData[key] = this.resolveTemplate(value, sourceRecord)
    }

    await (Model as any).create(resolvedData)
  }

  private static async actionSendNotification(
    action: { template: string; recipients: string[] },
    record: Record<string, any>
  ): Promise<void> {
    const Notification = ModelRegistry.get('notifications')
    if (!Notification) return

    const message = this.resolveTemplate(action.template, record)
    const recipients = action.recipients || []

    for (const userId of recipients) {
      const resolvedUserId = this.resolveTemplate(userId, record)
      await (Notification as any).create({
        userId: resolvedUserId,
        title: 'Automation',
        message,
        type: 'info',
        isRead: false,
      }).catch((err: any) => {
        logger.warn(`[AutomationEngine] Failed to send notification: ${err.message}`)
      })
    }
  }

  private static async actionWebhook(
    action: { url: string; method?: string; body?: any; headers?: Record<string, string> },
    record: Record<string, any>
  ): Promise<void> {
    const url = this.resolveTemplate(action.url, record)
    const method = (action.method || 'POST').toUpperCase()
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      ...(action.headers || {}),
    }

    const body = action.body
      ? JSON.stringify(this.resolveTemplateDeep(action.body, record))
      : JSON.stringify({ event: 'automation', record })

    const fetchOpts: RequestInit = { method, headers }
    if (!['GET', 'HEAD'].includes(method)) {
      fetchOpts.body = body
    }

    const res = await fetch(url, fetchOpts)
    if (!res.ok) {
      logger.warn(`[AutomationEngine] Webhook ${url} returned ${res.status}`)
    }
  }

  private static async actionExecuteServerAction(
    action: { model: string; method: string; ids?: string[] },
    record: Record<string, any>
  ): Promise<void> {
    const Model = ModelRegistry.get(action.model)
    if (!Model) {
      logger.warn(`[AutomationEngine] Model "${action.model}" not found for execute_action`)
      return
    }

    const method = (Model as any)[action.method]
    if (typeof method !== 'function') {
      logger.warn(`[AutomationEngine] Method "${action.method}" not found on "${action.model}"`)
      return
    }

    const ids = action.ids || [record.id]
    await method.call(Model, ids)
  }

  // ─── Domain Evaluation ───────────────────────────────────────

  /**
   * Simple client-side domain evaluation against a record.
   * Supports basic operators: =, !=, >, <, >=, <=, in, not in, like, ilike
   */
  private static evaluateDomain(domain: any[], record: Record<string, any>): boolean {
    if (!domain || domain.length === 0) return true

    for (const condition of domain) {
      if (!Array.isArray(condition) || condition.length < 3) continue

      const [field, operator, value] = condition
      const recordValue = record[field]

      let matches = false
      switch (operator) {
        case '=':
          matches = recordValue == value
          break
        case '!=':
          matches = recordValue != value
          break
        case '>':
          matches = recordValue > value
          break
        case '<':
          matches = recordValue < value
          break
        case '>=':
          matches = recordValue >= value
          break
        case '<=':
          matches = recordValue <= value
          break
        case 'in':
          matches = Array.isArray(value) && value.includes(recordValue)
          break
        case 'not in':
          matches = Array.isArray(value) && !value.includes(recordValue)
          break
        case 'like':
        case 'ilike':
          matches = typeof recordValue === 'string' && typeof value === 'string' &&
            recordValue.toLowerCase().includes(value.toLowerCase())
          break
        default:
          matches = true
      }

      if (!matches) return false
    }

    return true
  }

  // ─── Template Resolution ─────────────────────────────────────

  /**
   * Resolve {{fieldName}} templates in a string value.
   */
  private static resolveTemplate(value: any, record: Record<string, any>): any {
    if (typeof value !== 'string') return value
    return value.replace(/\{\{(\w+)\}\}/g, (_, field) => {
      return record[field] !== undefined ? String(record[field]) : ''
    })
  }

  /**
   * Deep template resolution for objects.
   */
  private static resolveTemplateDeep(obj: any, record: Record<string, any>): any {
    if (typeof obj === 'string') return this.resolveTemplate(obj, record)
    if (Array.isArray(obj)) return obj.map(item => this.resolveTemplateDeep(item, record))
    if (obj && typeof obj === 'object') {
      const result: Record<string, any> = {}
      for (const [key, value] of Object.entries(obj)) {
        result[key] = this.resolveTemplateDeep(value, record)
      }
      return result
    }
    return obj
  }
}
