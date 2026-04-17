import { Router, Request, Response } from 'express'
import { logger } from '@buildlish/core'
import { ComplianceService } from './ComplianceService'
import { AuditService } from './AuditService'

const router = Router()

// ─── Run a specific compliance check ─────────────────────────
router.post('/compliance/checks/:id/run', async (req: Request, res: Response) => {
  try {
    const result = await ComplianceService.runCheck(req.params.id)
    res.json({ success: true, data: result })
  } catch (error: any) {
    logger.error('Compliance check run error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Run all active compliance checks ────────────────────────
router.post('/compliance/run-all', async (_req: Request, res: Response) => {
  try {
    const result = await ComplianceService.runAllActive()
    res.json({ success: true, data: result })
  } catch (error: any) {
    logger.error('Run all compliance checks error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Get audit history for a specific record ─────────────────
router.get('/history/:model/:recordId', async (req: Request, res: Response) => {
  try {
    const { model, recordId } = req.params
    const limit = parseInt(req.query.limit as string) || 50
    const offset = parseInt(req.query.offset as string) || 0
    const history = await AuditService.getHistory(model, recordId, { limit, offset })
    res.json({ success: true, data: history })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Get audit summary stats ─────────────────────────────────
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const { AuditTrail } = await import('../models/AuditTrail.model')
    const { ComplianceCheck } = await import('../models/ComplianceCheck.model')
    const { AuditPolicy } = await import('../models/AuditPolicy.model')

    const [trails, checks, policies] = await Promise.all([
      AuditTrail.findAll({ limit: 1 }) as any,
      ComplianceCheck.findAll({ where: { isActive: true } as any }) as any,
      AuditPolicy.findAll({ where: { isActive: true } as any }) as any,
    ])

    const failedChecks = ((checks.data || []) as any[]).filter(
      (c: any) => c.status === 'failed'
    ).length
    const warningChecks = ((checks.data || []) as any[]).filter(
      (c: any) => c.status === 'warning'
    ).length

    res.json({
      success: true,
      data: {
        totalEvents: trails.total || 0,
        activePolicies: policies.data?.length || 0,
        activeChecks: checks.data?.length || 0,
        failedChecks,
        warningChecks,
      },
    })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

export { router as auditRoutes }
