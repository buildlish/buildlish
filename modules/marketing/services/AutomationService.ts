import { logger } from '@buildlish/core'

export class AutomationService {
  /**
   * Enroll a contact into an automation.
   * Called when trigger fires (event, schedule, manual, API).
   */
  static async enrollContact(automationId: string, contactId: string, contactModel: string = 'users', email?: string): Promise<void> {
    const { MarketingAutomation } = await import('../models/MarketingAutomation.model.js')
    const { MarketingAutomationEnrollment } = await import('../models/MarketingAutomationEnrollment.model.js')

    const automation = await MarketingAutomation.findById(automationId)
    if (!automation || automation.status !== 'active') {
      logger.warn(`Automation ${automationId} not active, skipping enrollment`)
      return
    }

    // Check if already enrolled
    if (!automation.allowReEntry) {
      const existing = await MarketingAutomationEnrollment.findAll({
        domain: [
          ['automationId', '=', automationId],
          ['contactId', '=', contactId],
          ['status', 'in', ['active', 'waiting']],
        ],
        limit: 1,
      })
      if (existing.length > 0) {
        logger.info(`Contact ${contactId} already enrolled in automation ${automationId}`)
        return
      }
    }

    // Check max enrollments
    if (automation.maxEnrollments) {
      if (automation.totalEnrolled >= automation.maxEnrollments) {
        logger.warn(`Automation ${automationId} reached max enrollments`)
        return
      }
    }

    // Find the first node (entry point)
    const nodes = automation.nodes || []
    const edges = automation.edges || []
    const startNode = nodes.find((n: any) => n.type === 'trigger' || n.type === 'start') || nodes[0]

    if (!startNode) {
      logger.error(`Automation ${automationId} has no start node`)
      return
    }

    // Find next node after start
    const nextEdge = edges.find((e: any) => e.source === startNode.id)
    const nextNodeId = nextEdge?.target || null

    // Create enrollment
    const enrollment = await MarketingAutomationEnrollment.create({
      automationId,
      contactModel,
      contactId,
      email,
      currentNodeId: nextNodeId || startNode.id,
      status: nextNodeId ? 'active' : 'completed',
      enrolledAt: new Date().toISOString(),
      nextActionAt: new Date().toISOString(), // Process immediately
      stateData: {},
    })

    // Update automation stats
    await MarketingAutomation.update(automationId, {
      totalEnrolled: (automation.totalEnrolled || 0) + 1,
      totalActive: (automation.totalActive || 0) + 1,
    })

    logger.info(`Enrolled contact ${contactId} into automation ${automation.name}`)
  }

  /**
   * Process the next node for an enrollment.
   * Called by cron every minute for enrollments where nextActionAt <= now().
   */
  static async processEnrollmentStep(enrollmentId: string): Promise<void> {
    const { MarketingAutomation } = await import('../models/MarketingAutomation.model.js')
    const { MarketingAutomationEnrollment } = await import('../models/MarketingAutomationEnrollment.model.js')

    const enrollment = await MarketingAutomationEnrollment.findById(enrollmentId)
    if (!enrollment || !['active', 'waiting'].includes(enrollment.status)) return

    const automation = await MarketingAutomation.findById(enrollment.automationId)
    if (!automation || automation.status !== 'active') {
      await MarketingAutomationEnrollment.update(enrollmentId, { status: 'exited' })
      return
    }

    const nodes = automation.nodes || []
    const edges = automation.edges || []
    const currentNode = nodes.find((n: any) => n.id === enrollment.currentNodeId)

    if (!currentNode) {
      await MarketingAutomationEnrollment.update(enrollmentId, {
        status: 'completed',
        completedAt: new Date().toISOString(),
      })
      return
    }

    try {
      // Execute node based on type
      const result = await AutomationService.executeNode(currentNode, enrollment, automation)

      // Find next node
      let nextNodeId: string | null = null
      if (result.branch) {
        // Conditional branching
        const nextEdge = edges.find((e: any) => e.source === currentNode.id && e.label === result.branch)
        nextNodeId = nextEdge?.target || null
      } else {
        const nextEdge = edges.find((e: any) => e.source === currentNode.id)
        nextNodeId = nextEdge?.target || null
      }

      if (!nextNodeId) {
        // No more nodes -- automation complete for this contact
        await MarketingAutomationEnrollment.update(enrollmentId, {
          status: 'completed',
          completedAt: new Date().toISOString(),
          currentNodeId: null,
        })
        await MarketingAutomation.update(automation.id, {
          totalCompleted: (automation.totalCompleted || 0) + 1,
          totalActive: Math.max(0, (automation.totalActive || 0) - 1),
        })
      } else {
        // Move to next node
        await MarketingAutomationEnrollment.update(enrollmentId, {
          currentNodeId: nextNodeId,
          status: result.wait ? 'waiting' : 'active',
          nextActionAt: result.nextActionAt || new Date().toISOString(),
          stateData: { ...(enrollment.stateData || {}), ...result.stateData },
        })
      }
    } catch (err: any) {
      logger.error(`Automation node error: ${err.message}`)
      await MarketingAutomationEnrollment.update(enrollmentId, {
        status: 'error',
        errorMessage: err.message,
      })
    }
  }

  /**
   * Execute a single automation node.
   * Returns { branch?, wait?, nextActionAt?, stateData? }
   */
  static async executeNode(
    node: any,
    enrollment: any,
    automation: any
  ): Promise<{ branch?: string; wait?: boolean; nextActionAt?: string; stateData?: any }> {
    const config = node.config || {}

    switch (node.type) {
      case 'send_email': {
        // Send email using CampaignService
        const { CampaignService } = await import('./CampaignService.js')
        // TODO: Create a one-off send using template from config.templateId
        logger.info(`Automation: Sending email to ${enrollment.email} (template: ${config.templateId})`)
        return {}
      }

      case 'wait': {
        // Wait for specified duration
        const delayMs = AutomationService.parseDuration(config.duration || '1d')
        const nextActionAt = new Date(Date.now() + delayMs).toISOString()
        logger.info(`Automation: Waiting ${config.duration} for ${enrollment.contactId}`)
        return { wait: true, nextActionAt }
      }

      case 'condition': {
        // Evaluate condition against contact data
        // config.field, config.operator, config.value
        // Returns branch: 'yes' or 'no'
        logger.info(`Automation: Evaluating condition for ${enrollment.contactId}`)
        // TODO: Load contact and evaluate condition
        return { branch: 'yes' }
      }

      case 'update_record': {
        // Update a field on the contact record
        // config.model, config.field, config.value
        logger.info(`Automation: Updating ${config.model}.${config.field} for ${enrollment.contactId}`)
        return {}
      }

      case 'add_tag': {
        logger.info(`Automation: Adding tag "${config.tag}" to ${enrollment.contactId}`)
        return {}
      }

      case 'webhook': {
        // POST to external URL
        if (config.url) {
          try {
            await fetch(config.url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                automationId: automation.id,
                enrollmentId: enrollment.id,
                contactId: enrollment.contactId,
                contactModel: enrollment.contactModel,
                nodeId: node.id,
                stateData: enrollment.stateData,
              }),
            })
          } catch (err: any) {
            logger.error(`Automation webhook failed: ${err.message}`)
          }
        }
        return {}
      }

      case 'notify': {
        // Send in-app notification
        try {
          const { NotifyService } = await import('../../notify/src/NotifyService.js')
          await NotifyService.send({
            template: config.templateCode,
            recipients: [enrollment.contactId],
            context: enrollment.stateData || {},
            channels: config.channels || ['in_app'],
          })
        } catch (err: any) {
          logger.warn(`Notify service unavailable: ${err.message}`)
        }
        return {}
      }

      default:
        logger.warn(`Unknown automation node type: ${node.type}`)
        return {}
    }
  }

  /** Parse duration string like '1d', '2h', '30m' to milliseconds */
  static parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)(m|h|d|w)$/)
    if (!match) return 24 * 60 * 60 * 1000 // default 1 day
    const value = parseInt(match[1])
    const unit = match[2]
    switch (unit) {
      case 'm': return value * 60 * 1000
      case 'h': return value * 60 * 60 * 1000
      case 'd': return value * 24 * 60 * 60 * 1000
      case 'w': return value * 7 * 24 * 60 * 60 * 1000
      default: return value * 24 * 60 * 60 * 1000
    }
  }
}
