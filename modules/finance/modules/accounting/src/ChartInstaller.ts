import { logger, TenantContext } from '@buildlish/core'
import { Account } from '../models/Account.model'
import { AccountType } from '../models/AccountType.model'
import { AccountPurpose } from '../models/AccountPurpose.model'
import { Journal } from '../models/Journal.model'
import { Tax } from '../models/Tax.model'
import { FiscalYear } from '../models/FiscalYear.model'
import { AccountingPeriod } from '../models/AccountingPeriod.model'
import { invalidatePostingCaches } from './PostingHelpers'
import type { ChartTemplate, ChartAccount } from '../data/chart_templates/types'

export interface InstallChartOptions {
  /** Target company. Required — accounts/journals scope to it. */
  companyId: string
  /** Chart template code (e.g. `'us_gaap'`, `'ksa_socpa'`). */
  templateCode: string
  /** Get the full template object — for cases where you want to override
   *  defaults before installing. If both are provided, `template` wins. */
  template?: ChartTemplate
  /** Optionally restrict to specific years. Default: current calendar year. */
  fiscalYear?: number
  /** Skip components selectively. */
  skipAccounts?: boolean
  skipPurposes?: boolean
  skipJournals?: boolean
  skipTaxes?: boolean
  skipFiscalYear?: boolean
}

export interface InstallChartResult {
  accountsCreated: number
  purposesBound: number
  journalsCreated: number
  taxesCreated: number
  fiscalYearCreated: boolean
  periodsCreated: number
  templateCode: string
}

/**
 * Install a chart of accounts into a company. Idempotent — running
 * twice is a no-op for rows that already exist (matched by company + code).
 *
 *   const installer = new ChartInstaller()
 *   await installer.install({ companyId, templateCode: 'us_gaap' })
 *
 * Order:
 *   1. Resolve AccountType ids from the seed table
 *   2. Create accounts in parent-first order so parentId can resolve
 *   3. Bind AccountPurpose rows (purpose → account uuid)
 *   4. Create Journal rows
 *   5. Create Tax rows
 *   6. Create FiscalYear + AccountingPeriods
 */
export class ChartInstaller {
  async install(options: InstallChartOptions): Promise<InstallChartResult> {
    const tpl = options.template || (await this.resolveTemplate(options.templateCode))
    if (!tpl) throw new Error(`Unknown chart template: ${options.templateCode}`)

    return TenantContext.runAsync(
      { tenantId: TenantContext.getTenantId() },
      async () => {
        const accountCount = options.skipAccounts ? 0 : await this.installAccounts(tpl, options.companyId)
        const purposeCount = options.skipPurposes ? 0 : await this.installPurposes(tpl, options.companyId)
        const journalCount = options.skipJournals ? 0 : await this.installJournals(tpl, options.companyId)
        const taxCount = options.skipTaxes ? 0 : await this.installTaxes(tpl, options.companyId)
        const { fyCreated, periodsCreated } = options.skipFiscalYear
          ? { fyCreated: false, periodsCreated: 0 }
          : await this.installFiscalCalendar(tpl, options.companyId, options.fiscalYear)

        invalidatePostingCaches()

        logger.info(
          `[accounting] chart "${tpl.code}" installed into company ${options.companyId}: ` +
          `${accountCount} accounts, ${purposeCount} purposes, ${journalCount} journals, ` +
          `${taxCount} taxes, ${periodsCreated} periods`,
        )

        return {
          accountsCreated: accountCount,
          purposesBound: purposeCount,
          journalsCreated: journalCount,
          taxesCreated: taxCount,
          fiscalYearCreated: fyCreated,
          periodsCreated,
          templateCode: tpl.code,
        }
      },
    )
  }

  // Internal — avoids a top-level import cycle with the template registry.
  private async resolveTemplate(code: string): Promise<ChartTemplate | undefined> {
    const { getChartTemplate } = await import('../data/chart_templates/index.js')
    return getChartTemplate(code)
  }

  // ── Accounts ────────────────────────────────────────────────────────
  private async installAccounts(tpl: ChartTemplate, companyId: string): Promise<number> {
    // Cache type code → id
    const typeIds = new Map<string, string>()
    const types = await AccountType.findAll<any>({ limit: 500 })
    for (const t of types) typeIds.set(t.code, t.id)

    // Order parent-first using a topological sort by parentCode depth
    const accounts = topoSort(tpl.accounts)
    const codeToId = new Map<string, string>()
    let created = 0

    for (const acc of accounts) {
      const typeId = typeIds.get(acc.typeCode)
      if (!typeId) {
        logger.warn(`[chart-install] unknown AccountType "${acc.typeCode}" for account ${acc.code} — skipping`)
        continue
      }
      const existing = await Account.findOne<any>({ code: acc.code, companyId })
      if (existing) {
        codeToId.set(acc.code, existing.id)
        continue
      }
      const parentId = acc.parentCode ? codeToId.get(acc.parentCode) : undefined
      const created$ = await Account.create<any>({
        code: acc.code,
        name: acc.name,
        accountTypeId: typeId,
        parentId,
        isGroup: !!acc.isGroup,
        reconcile: !!acc.reconcile,
        currencyCode: acc.currencyCode,
        tags: acc.tags,
        companyId,
        isActive: true,
      })
      codeToId.set(acc.code, created$.id)
      created++
    }
    return created
  }

  // ── Purposes ────────────────────────────────────────────────────────
  private async installPurposes(tpl: ChartTemplate, companyId: string): Promise<number> {
    let bound = 0
    for (const [purposeCode, accountCode] of Object.entries(tpl.purposes)) {
      const account = await Account.findOne<any>({ code: accountCode, companyId })
      if (!account) {
        logger.warn(`[chart-install] purpose "${purposeCode}" → account "${accountCode}" not found, skipping`)
        continue
      }
      const existing = await AccountPurpose.findOne<any>({ code: purposeCode, companyId, partnerId: null as any, productCategoryId: null as any })
      if (existing) {
        if (existing.accountId !== account.id) {
          await AccountPurpose.update(existing.id, { accountId: account.id })
          bound++
        }
        continue
      }
      await AccountPurpose.create<any>({
        code: purposeCode,
        name: purposeCode,
        companyId,
        accountId: account.id,
        priority: 100,
        isActive: true,
      })
      bound++
    }
    return bound
  }

  // ── Journals ────────────────────────────────────────────────────────
  private async installJournals(tpl: ChartTemplate, companyId: string): Promise<number> {
    let created = 0
    // Resolve purposes back to account ids so journal default accounts can be set
    const purposeBindings = await AccountPurpose.findAll<any>({
      where: { companyId, isActive: true },
      limit: 500,
    })
    const purposeToAccountId = new Map<string, string>()
    for (const b of purposeBindings) {
      if (!b.partnerId && !b.productCategoryId) purposeToAccountId.set(b.code, b.accountId)
    }

    for (const j of tpl.journals) {
      const existing = await Journal.findOne<any>({ code: j.code, companyId })
      if (existing) continue
      await Journal.create<any>({
        name: j.name,
        code: j.code,
        journalType: j.type,
        sequencePrefix: j.sequencePrefix,
        currencyCode: j.currencyCode || tpl.currency,
        companyId,
        defaultDebitAccountId: j.defaultDebitPurpose ? purposeToAccountId.get(j.defaultDebitPurpose) : undefined,
        defaultCreditAccountId: j.defaultCreditPurpose ? purposeToAccountId.get(j.defaultCreditPurpose) : undefined,
        isActive: true,
        sequence: 10,
      })
      created++
    }
    return created
  }

  // ── Taxes ───────────────────────────────────────────────────────────
  private async installTaxes(tpl: ChartTemplate, companyId: string): Promise<number> {
    let created = 0
    const purposeBindings = await AccountPurpose.findAll<any>({
      where: { companyId, isActive: true },
      limit: 500,
    })
    const purposeToAccountId = new Map<string, string>()
    for (const b of purposeBindings) {
      if (!b.partnerId && !b.productCategoryId) purposeToAccountId.set(b.code, b.accountId)
    }

    for (const t of tpl.taxes) {
      const existing = await Tax.findOne<any>({ code: t.code, companyId })
      if (existing) continue
      await Tax.create<any>({
        name: t.name,
        code: t.code,
        companyId,
        countryCode: t.countryCode,
        typeUse: t.typeUse,
        computation: t.computation,
        amount: t.amount,
        taxAccountId: t.taxAccountPurpose ? purposeToAccountId.get(t.taxAccountPurpose) : undefined,
        refundAccountId: t.refundAccountPurpose ? purposeToAccountId.get(t.refundAccountPurpose) : undefined,
        includeInBase: !!t.includeInBase,
        sequence: t.sequence ?? 10,
        isActive: true,
      })
      created++
    }
    return created
  }

  // ── Fiscal Calendar ─────────────────────────────────────────────────
  private async installFiscalCalendar(
    tpl: ChartTemplate,
    companyId: string,
    yearOverride?: number,
  ): Promise<{ fyCreated: boolean; periodsCreated: number }> {
    const year = yearOverride ?? new Date().getUTCFullYear()
    const startMonth = tpl.fiscalYear.startMonth || 1
    const fyName = startMonth === 1 ? `FY ${year}` : `FY ${year}/${year + 1}`
    const fyCode = `${year}`

    const existingFy = await FiscalYear.findOne<any>({ code: fyCode, companyId })
    let fyId = existingFy?.id
    let fyCreated = false
    if (!existingFy) {
      const start = new Date(Date.UTC(year, startMonth - 1, 1))
      const end = new Date(Date.UTC(year + (startMonth === 1 ? 1 : 1), startMonth - 1, 0))
      const fy = await FiscalYear.create<any>({
        name: fyName,
        code: fyCode,
        companyId,
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
        state: 'open',
      })
      fyId = fy.id
      fyCreated = true
    }

    // Periods
    let periodsCreated = 0
    const stepMonths = tpl.fiscalYear.periodLength === 'quarterly' ? 3 : 1
    const totalSteps = 12 / stepMonths
    for (let i = 0; i < totalSteps; i++) {
      const periodStartMonthIdx = (startMonth - 1 + i * stepMonths) % 12
      const yearOffset = Math.floor((startMonth - 1 + i * stepMonths) / 12)
      const periodYear = year + yearOffset
      const start = new Date(Date.UTC(periodYear, periodStartMonthIdx, 1))
      const end = new Date(Date.UTC(periodYear, periodStartMonthIdx + stepMonths, 0))
      const code = `${periodYear}-${String(periodStartMonthIdx + 1).padStart(2, '0')}`
      const name = stepMonths === 3
        ? `Q${i + 1} ${periodYear}`
        : start.toLocaleString('en-US', { month: 'short', year: 'numeric' })

      const existingPeriod = await AccountingPeriod.findOne<any>({ code, companyId })
      if (existingPeriod) continue
      await AccountingPeriod.create<any>({
        name,
        code,
        fiscalYearId: fyId,
        companyId,
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
        sequence: (i + 1) * 10,
        state: 'open',
      })
      periodsCreated++
    }

    return { fyCreated, periodsCreated }
  }
}

// Topological sort by parent depth so parent rows insert before children.
function topoSort(accounts: ChartAccount[]): ChartAccount[] {
  const byCode = new Map<string, ChartAccount>(accounts.map((a) => [a.code, a]))
  const depth = new Map<string, number>()
  const computeDepth = (a: ChartAccount): number => {
    if (!a.parentCode) return 0
    if (depth.has(a.code)) return depth.get(a.code)!
    const parent = byCode.get(a.parentCode)
    const d = parent ? 1 + computeDepth(parent) : 0
    depth.set(a.code, d)
    return d
  }
  for (const a of accounts) computeDepth(a)
  return [...accounts].sort(
    (a, b) =>
      (depth.get(a.code) ?? 0) - (depth.get(b.code) ?? 0) ||
      a.code.localeCompare(b.code),
  )
}
