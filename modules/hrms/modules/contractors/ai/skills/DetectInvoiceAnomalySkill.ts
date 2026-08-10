import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * contractors.detect_invoice_anomaly — flag suspect contractor
 * invoices: near-duplicates (same amount + period across two
 * invoices), out-of-band rate (differs from assignment.billingRate),
 * period overlaps another invoice, or amount exceeds remaining
 * budget.
 */
export default class DetectInvoiceAnomalySkill extends BaseSkill {
  readonly name = 'contractors.detect_invoice_anomaly'
  readonly description = 'Flag anomalous contractor invoices (duplicates, out-of-band rates, period overlaps, budget breach).'
  readonly inputSchema = { type: 'object', properties: { lookbackDays: { type: 'integer', default: 60 } } }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { ContractorInvoice } = await import('../../models/ContractorInvoice.model')
    const { ContractorAssignment } = await import('../../models/ContractorAssignment.model')

    const lookback = new Date()
    lookback.setDate(lookback.getDate() - (input.lookbackDays ?? 60))
    const invoices: any[] = await (ContractorInvoice as any).findAll({
      where: { invoiceDate: { $gte: lookback.toISOString().slice(0, 10) }, state: { $nin: ['rejected', 'cancelled', 'archived'] } },
    }) ?? []

    const flagged: any[] = []
    for (let i = 0; i < invoices.length; i++) {
      const a = invoices[i]
      const flags: string[] = []
      const assignment: any = await (ContractorAssignment as any).findById(a.assignmentId)
      if (assignment) {
        if (assignment.billingRate && a.lineItems?.some?.((li: any) => li.rate && Math.abs(li.rate - assignment.billingRate) / assignment.billingRate > 0.1)) flags.push('rate-differs-from-sow')
        const remaining = (assignment.budgetAmount ?? 0) - (assignment.invoicedAmount ?? 0) + Number(a.amountGross ?? 0)
        if (Number(a.amountGross ?? 0) > remaining) flags.push('exceeds-remaining-budget')
      }
      for (let j = 0; j < invoices.length; j++) {
        if (i === j) continue
        const b = invoices[j]
        if (a.contractorId === b.contractorId && a.assignmentId === b.assignmentId && Number(a.amountGross) === Number(b.amountGross) && a.periodStart === b.periodStart && a.periodEnd === b.periodEnd) {
          flags.push('duplicate-of-another-invoice')
          break
        }
        if (a.contractorId === b.contractorId && a.periodStart && a.periodEnd && b.periodStart && b.periodEnd && a.periodStart <= b.periodEnd && b.periodStart <= a.periodEnd) flags.push('period-overlap')
      }
      if (flags.length > 0) flagged.push({ id: a.id, flags })
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const f of flagged) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.contractors',
        skillCode: this.name,
        subjectModel: 'hr_contractor_invoices',
        subjectId: f.id,
        kind: 'classify',
        summary: `Invoice anomaly (${f.flags.join(', ')})`,
        proposal: { aiAnomalyFlags: f.flags },
        explanation: `Triggered: ${f.flags.join(', ')}.`,
        confidence: 0.8,
        status: 'pending',
      })
    }
    return { success: true, message: `${flagged.length} invoice(s) flagged.`, output: { flagged } }
  }
}
