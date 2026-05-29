import { ModelRegistry, logger } from '@buildlish/core'

/**
 * PayrollEngine — turn (Employee × Contract × Period × Worked-time) into
 * a fully computed Payslip with PayslipLines.
 *
 * Algorithm:
 *   1. Resolve inputs — employee, contract, structure, worked days/hours,
 *      leave totals, OT hours. Period dates determine which IncomeTaxSlab
 *      rows are effective.
 *   2. Walk StructureLines in `sequence` order. Each line references a
 *      SalaryComponent + optional per-line overrides. Each compute method
 *      reads from a running `ctx.amounts` map so later components can
 *      reference earlier ones (HRA = 40% of basic, OT = per-hour × OT
 *      hours, etc.).
 *   3. After earnings + non-tax deductions are summed, compute income
 *      tax + social-security contributions by walking IncomeTaxSlab rows
 *      matching countryCode + regime + fiscalYear, applying progressive
 *      brackets to the *annualised* gross. Convert back to per-period.
 *   4. Aggregate the totals on the Payslip header and persist
 *      PayslipLines (snapshotted code/name/type so future renames don't
 *      mutate history).
 *
 * No country-specific code lives here. The engine is data-driven: every
 * locale-specific behaviour is encoded as a SalaryComponent / Structure
 * / IncomeTaxSlab row.
 *
 * Idempotency:
 *   - Re-running compute() on a payslip *replaces* its lines and
 *     re-derives totals. The header `state` stays `computed` (or moves
 *     draft→computed). Callers must guard if they want to prevent
 *     re-compute on paid payslips — actionMarkPaid already does this.
 */
export interface ComputeOptions {
  /** Override worked-time inputs (otherwise read from payslip header). */
  workedDays?: number
  workedHours?: number
  leaveDays?: number
  unpaidLeaveDays?: number
  overtimeHours?: number
  publicHolidayDays?: number
  /** Override the country used for tax slab lookup. */
  countryCode?: string
  /** Per-component overrides for ad-hoc bonuses, commission inputs, etc. */
  componentInputs?: Record<string, number>
}

export interface ComputeResult {
  payslipId: string
  state: 'computed' | 'failed'
  grossAmount: number
  taxableAmount: number
  deductionsAmount: number
  taxAmount: number
  netAmount: number
  employerContribAmount: number
  lineCount: number
  warnings: string[]
  error?: string
}

export class PayrollEngine {
  /**
   * Compute a single payslip from its existing header + the structure
   * its contract points at. Replaces any existing lines.
   */
  static async compute(payslipId: string, opts: ComputeOptions = {}): Promise<ComputeResult> {
    const Payslip: any = ModelRegistry.get('hr_payslips')
    const PayslipLine: any = ModelRegistry.get('hr_payslip_lines')
    const EmploymentContract: any = ModelRegistry.get('hr_employment_contracts')
    const SalaryStructure: any = ModelRegistry.get('hr_salary_structures')
    const StructureLine: any = ModelRegistry.get('hr_structure_lines')
    const SalaryComponent: any = ModelRegistry.get('hr_salary_components')
    const Company: any = ModelRegistry.get('companies')
    const IncomeTaxSlab: any = ModelRegistry.get('hr_income_tax_slabs')

    if (!Payslip || !StructureLine || !SalaryComponent || !PayslipLine) {
      return failure(payslipId, 'payroll models not registered')
    }

    const payslip = await Payslip.findById(payslipId)
    if (!payslip) return failure(payslipId, `payslip ${payslipId} not found`)
    if (payslip.state === 'paid' || payslip.state === 'cancelled') {
      return failure(payslipId, `payslip is ${payslip.state} — refusing to recompute`)
    }

    const contract = payslip.contractId
      ? await EmploymentContract.findById(payslip.contractId).catch(() => null)
      : null
    const structureId = payslip.structureId || contract?.salaryStructureId
    if (!structureId) {
      return failure(payslipId, 'no salary structure on payslip or contract')
    }
    const structure = await SalaryStructure.findById(structureId).catch(() => null)
    if (!structure) return failure(payslipId, `structure ${structureId} not found`)

    // ── Load + sort structure lines ─────────────────────────────────
    const structureLines: any[] = await StructureLine.findAll({
      where: { structureId, isActive: true },
      orderBy: ['sequence'],
    }).catch(() => [])
    if (structureLines.length === 0) {
      return failure(payslipId, `structure ${structureId} has no active lines`)
    }

    // Hydrate component definitions
    const componentIds = Array.from(new Set(structureLines.map((l) => l.componentId).filter(Boolean)))
    const components: any[] = await SalaryComponent.findAll({ where: { id: componentIds } }).catch(() => [])
    const componentById = new Map<string, any>(components.map((c) => [c.id, c]))

    // ── Build evaluation context ────────────────────────────────────
    const inputs = mergeInputs(payslip, contract, opts)
    const ctx: EvalContext = {
      payslip,
      contract,
      structure,
      inputs,
      amounts: new Map(),             // componentCode → amount
      lines: [] as DraftLine[],
      warnings: [] as string[],
    }

    // ── Walk lines + compute each ───────────────────────────────────
    for (const sl of structureLines) {
      const comp = componentById.get(sl.componentId)
      if (!comp || comp.isActive === false) continue

      // Optional condition gate (free-form text; safe-eval if you want
      // to wire it — for now treat any non-empty condition as "skip
      // unless explicitly approved via componentInputs[code]").
      if (sl.condition && !inputs.componentInputs?.[comp.code]) {
        ctx.warnings.push(`Skipped ${comp.code} (conditional, no input)`)
        continue
      }

      const amount = computeLineAmount(comp, sl, ctx)
      ctx.amounts.set(comp.code, amount)

      ctx.lines.push({
        componentId: comp.id,
        code: comp.code,
        name: comp.name,
        componentType: comp.componentType,
        sequence: sl.sequence,
        computeMethod: comp.computeMethod,
        rate: sl.rateOverride ?? comp.rate ?? null,
        base: ctx.amounts.get(comp.baseComponentCode || 'BASIC') ?? null,
        quantity: lineQuantity(comp, ctx),
        amount,
        appearsOnPayslip: comp.appearsOnPayslip !== false,
        includeInGross: comp.includeInGross !== false,
        includeInTaxable: comp.includeInTaxable !== false,
      })
    }

    // ── Compute tax + statutory contributions from data slabs ──────
    const countryCode = (opts.countryCode || (await resolveCountryCode(payslip, Company))) || null
    if (countryCode && IncomeTaxSlab) {
      const taxableAnnual = annualise(sumWhere(ctx.lines, (l) => l.includeInTaxable && l.amount > 0), inputs)
      const slabs: any[] = await IncomeTaxSlab.findAll({
        where: { countryCode, regime: 'income_tax', isActive: true },
        orderBy: ['slabSequence'],
      }).catch(() => [])
      const effective = slabs.filter((s) => slabEffective(s, payslip.payDate || payslip.periodEnd))

      if (effective.length > 0) {
        const annualTax = computeProgressive(effective, taxableAnnual)
        const periodTax = perPeriod(annualTax, inputs)
        ctx.lines.push({
          componentId: null,
          code: `TAX_${countryCode}`,
          name: `Income tax (${countryCode})`,
          componentType: 'tax',
          sequence: 9000,
          computeMethod: 'formula',
          rate: null,
          base: taxableAnnual,
          quantity: 1,
          amount: round2(periodTax),
          appearsOnPayslip: true,
          includeInGross: false,
          includeInTaxable: false,
        })
      }

      // Social security (employee share). Employer regime not on payslip.
      const ssSlabs: any[] = await IncomeTaxSlab.findAll({
        where: { countryCode, regime: 'social_security', isActive: true },
        orderBy: ['slabSequence'],
      }).catch(() => [])
      const ssEffective = ssSlabs.filter((s) => slabEffective(s, payslip.payDate || payslip.periodEnd))
      const ssBaseAnnual = annualise(ctx.amounts.get('BASIC') || 0, inputs)
      if (ssEffective.length > 0) {
        const ssAnnual = computeProgressive(ssEffective, ssBaseAnnual)
        const ssPeriod = perPeriod(ssAnnual, inputs)
        ctx.lines.push({
          componentId: null,
          code: `SS_EMP_${countryCode}`,
          name: `Social security (${countryCode})`,
          componentType: 'contribution',
          sequence: 9100,
          computeMethod: 'formula',
          rate: null,
          base: ssBaseAnnual,
          quantity: 1,
          amount: round2(ssPeriod),
          appearsOnPayslip: true,
          includeInGross: false,
          includeInTaxable: false,
        })
      }

      // Employer share — not on payslip, but tracked on the header.
      const empSlabs: any[] = await IncomeTaxSlab.findAll({
        where: { countryCode, regime: 'employer_social_security', isActive: true },
        orderBy: ['slabSequence'],
      }).catch(() => [])
      const empEffective = empSlabs.filter((s) => slabEffective(s, payslip.payDate || payslip.periodEnd))
      let employerContrib = 0
      if (empEffective.length > 0) {
        employerContrib = perPeriod(computeProgressive(empEffective, ssBaseAnnual), inputs)
      }
      ctx.amounts.set('__EMPLOYER_CONTRIB__', round2(employerContrib))
    } else if (!countryCode) {
      ctx.warnings.push('no country code; skipped tax + social security')
    }

    // ── Aggregate header totals ─────────────────────────────────────
    const gross = sumWhere(ctx.lines, (l) => l.includeInGross && l.amount > 0)
    const taxable = sumWhere(ctx.lines, (l) => l.includeInTaxable && l.amount > 0)
    const deductions = sumWhere(
      ctx.lines,
      (l) => l.componentType === 'deduction' || l.componentType === 'loan',
    )
    const tax = sumWhere(
      ctx.lines,
      (l) => l.componentType === 'tax' || l.componentType === 'contribution',
    )
    const net = gross - deductions - tax
    const employerContrib = ctx.amounts.get('__EMPLOYER_CONTRIB__') || 0

    // ── Persist: replace lines + update header ─────────────────────
    try {
      // Delete existing lines for this payslip (idempotent recompute).
      const oldLines: any[] = await PayslipLine.findAll({ where: { payslipId } }).catch(() => [])
      for (const ol of oldLines) {
        await PayslipLine.delete(ol.id).catch(() => {})
      }
      for (const dl of ctx.lines) {
        await PayslipLine.create({ payslipId, ...dl }).catch((e: any) => {
          ctx.warnings.push(`failed to write line ${dl.code}: ${e?.message || e}`)
        })
      }
      await Payslip.update(payslipId, {
        state: 'computed',
        computedAt: new Date(),
        grossAmount: round2(gross),
        taxableAmount: round2(taxable),
        deductionsAmount: round2(deductions),
        taxAmount: round2(tax),
        netAmount: round2(net),
        employerContribAmount: round2(employerContrib),
        workedDays: inputs.workedDays,
        workedHours: inputs.workedHours,
        leaveDays: inputs.leaveDays,
        unpaidLeaveDays: inputs.unpaidLeaveDays,
        overtimeHours: inputs.overtimeHours,
      })
    } catch (err: any) {
      return failure(payslipId, err?.message || String(err))
    }

    return {
      payslipId,
      state: 'computed',
      grossAmount: round2(gross),
      taxableAmount: round2(taxable),
      deductionsAmount: round2(deductions),
      taxAmount: round2(tax),
      netAmount: round2(net),
      employerContribAmount: round2(employerContrib),
      lineCount: ctx.lines.length,
      warnings: ctx.warnings,
    }
  }

  /**
   * Compute every draft/computed payslip on a run, in parallel chunks.
   * Refreshes the run's aggregate totals on completion.
   */
  static async computeRun(runId: string, opts: ComputeOptions = {}): Promise<{
    runId: string
    total: number
    succeeded: number
    failed: number
    results: ComputeResult[]
  }> {
    const Payslip: any = ModelRegistry.get('hr_payslips')
    const PayrollRun: any = ModelRegistry.get('hr_payroll_runs')
    const slips: any[] = await Payslip.findAll({
      where: { runId, state: ['draft', 'computed'] },
    }).catch(() => [])

    const results: ComputeResult[] = []
    // Sequential — payroll volumes per company are usually <500 rows
    // and the engine reads + writes the same models, so contention
    // outweighs parallelism for small batches.
    for (const slip of slips) {
      const r = await this.compute(slip.id, opts).catch((e: any) => failure(slip.id, e?.message || String(e)))
      results.push(r)
    }
    const succeeded = results.filter((r) => r.state === 'computed').length
    const failed = results.length - succeeded

    // Refresh run aggregates
    if (PayrollRun) {
      const totals = results.reduce(
        (acc, r) => {
          if (r.state !== 'computed') return acc
          acc.totalGross += r.grossAmount
          acc.totalDeductions += r.deductionsAmount
          acc.totalTax += r.taxAmount
          acc.totalNet += r.netAmount
          acc.totalEmployerContrib += r.employerContribAmount
          return acc
        },
        { totalGross: 0, totalDeductions: 0, totalTax: 0, totalNet: 0, totalEmployerContrib: 0 },
      )
      await PayrollRun.update(runId, {
        state: 'computed',
        computedAt: new Date(),
        employeeCount: results.length,
        totalGross: round2(totals.totalGross),
        totalDeductions: round2(totals.totalDeductions),
        totalTax: round2(totals.totalTax),
        totalNet: round2(totals.totalNet),
        totalEmployerContrib: round2(totals.totalEmployerContrib),
      }).catch((e: any) => {
        logger.warn(`[PayrollEngine] PayrollRun update failed: ${e?.message}`)
      })
    }

    return { runId, total: results.length, succeeded, failed, results }
  }
}

// ─────────────────────────────────────────────────────────────────────
// Internals
// ─────────────────────────────────────────────────────────────────────

interface DraftLine {
  componentId: string | null
  code: string
  name: string
  componentType: string
  sequence: number
  computeMethod: string | null
  rate: number | null
  base: number | null
  quantity: number | null
  amount: number
  appearsOnPayslip: boolean
  includeInGross: boolean
  includeInTaxable: boolean
}

interface EvalContext {
  payslip: any
  contract: any
  structure: any
  inputs: {
    workedDays: number
    workedHours: number
    leaveDays: number
    unpaidLeaveDays: number
    overtimeHours: number
    publicHolidayDays: number
    periodsPerYear: number
    componentInputs?: Record<string, number>
  }
  amounts: Map<string, number>
  lines: DraftLine[]
  warnings: string[]
}

function mergeInputs(payslip: any, contract: any, opts: ComputeOptions): EvalContext['inputs'] {
  return {
    workedDays: opts.workedDays ?? (Number(payslip.workedDays) || 0),
    workedHours: opts.workedHours ?? (Number(payslip.workedHours) || 0),
    leaveDays: opts.leaveDays ?? (Number(payslip.leaveDays) || 0),
    unpaidLeaveDays: opts.unpaidLeaveDays ?? (Number(payslip.unpaidLeaveDays) || 0),
    overtimeHours: opts.overtimeHours ?? (Number(payslip.overtimeHours) || 0),
    publicHolidayDays: opts.publicHolidayDays ?? (Number(payslip.publicHolidayDays) || 0),
    periodsPerYear: periodsPerYearForContract(contract),
    componentInputs: opts.componentInputs,
  }
}

function periodsPerYearForContract(contract: any): number {
  // Default monthly. Daily/hourly contracts compute differently but
  // are out of scope for v1 — they'd treat the period as a single
  // pay run regardless.
  if (!contract) return 12
  switch (contract.wageType) {
    case 'annual':
      return 1
    case 'monthly':
      return 12
    case 'daily':
    case 'hourly':
    case 'piece_rate':
      return 12
    default:
      return 12
  }
}

function lineQuantity(comp: any, ctx: EvalContext): number | null {
  switch (comp.computeMethod) {
    case 'per_day':
      return comp.code === 'UNPAID_LEAVE' ? ctx.inputs.unpaidLeaveDays : ctx.inputs.workedDays
    case 'per_hour':
      return comp.code === 'OT' ? ctx.inputs.overtimeHours : ctx.inputs.workedHours
    default:
      return null
  }
}

function computeLineAmount(comp: any, line: any, ctx: EvalContext): number {
  const rate = line.rateOverride ?? comp.rate ?? 0
  const amountFixed = line.amountOverride ?? comp.amount ?? 0
  const basic = ctx.amounts.get('BASIC') || 0
  const gross = sumValues(ctx.amounts)

  // Ad-hoc inputs (bonus, commission) override the canonical value.
  const input = ctx.inputs.componentInputs?.[comp.code]
  if (input !== undefined) return clampToLine(input, line)

  let raw = 0
  switch (comp.computeMethod) {
    case 'fixed':
      raw = Number(amountFixed)
      break
    case 'percent_of_basic':
      raw = basic * Number(rate)
      break
    case 'percent_of_gross':
      raw = gross * Number(rate)
      break
    case 'percent_of_component': {
      const baseVal = ctx.amounts.get(comp.baseComponentCode || '') || 0
      raw = baseVal * Number(rate)
      break
    }
    case 'per_day':
      raw = Number(amountFixed) * (lineQuantity(comp, ctx) || 0)
      break
    case 'per_hour':
      raw = Number(amountFixed) * (lineQuantity(comp, ctx) || 0)
      break
    case 'formula':
      // Sandboxed eval is out of scope for v1; emit 0 + warn.
      ctx.warnings.push(`Formula not yet evaluated for ${comp.code}`)
      raw = Number(amountFixed)
      break
    default:
      raw = Number(amountFixed)
  }

  return clampToLine(round2(raw), line)
}

function clampToLine(amount: number, line: any): number {
  if (line.minAmount != null && amount < Number(line.minAmount)) return Number(line.minAmount)
  if (line.maxAmount != null && amount > Number(line.maxAmount)) return Number(line.maxAmount)
  return amount
}

async function resolveCountryCode(payslip: any, Company: any): Promise<string | null> {
  if (!Company || !payslip?.companyId) return null
  const c = await Company.findById(payslip.companyId).catch(() => null)
  return c?.countryCode || c?.country || null
}

function slabEffective(slab: any, asOf: any): boolean {
  if (!slab.effectiveFrom) return true
  const d = asOf ? new Date(asOf) : new Date()
  if (new Date(slab.effectiveFrom) > d) return false
  if (slab.effectiveTo && new Date(slab.effectiveTo) < d) return false
  return true
}

function computeProgressive(slabs: any[], amount: number): number {
  // Slabs assumed ordered by slabFrom ascending, contiguous.
  let total = 0
  for (const s of slabs) {
    const from = Number(s.slabFrom) || 0
    const to = s.slabTo == null ? Infinity : Number(s.slabTo)
    if (amount <= from) continue
    const inThisBracket = Math.min(amount, to) - from
    if (inThisBracket <= 0) continue
    total += inThisBracket * (Number(s.taxRatePercent) / 100)
    if (s.flatComponent) total += Number(s.flatComponent)
    if (amount <= to) break
  }
  return total
}

function annualise(perPeriod: number, inputs: EvalContext['inputs']): number {
  return perPeriod * inputs.periodsPerYear
}

function perPeriod(annual: number, inputs: EvalContext['inputs']): number {
  return annual / Math.max(1, inputs.periodsPerYear)
}

function sumValues(map: Map<string, number>): number {
  let total = 0
  for (const v of map.values()) total += v
  return total
}

function sumWhere(lines: DraftLine[], pred: (l: DraftLine) => boolean): number {
  return lines.reduce((acc, l) => (pred(l) ? acc + l.amount : acc), 0)
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function failure(payslipId: string, message: string): ComputeResult {
  return {
    payslipId,
    state: 'failed',
    grossAmount: 0,
    taxableAmount: 0,
    deductionsAmount: 0,
    taxAmount: 0,
    netAmount: 0,
    employerContribAmount: 0,
    lineCount: 0,
    warnings: [],
    error: message,
  }
}
