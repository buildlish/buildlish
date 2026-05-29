import { eventBus, TenantContext, logger, getActiveTraceparent } from '@buildlish/core'
import { JournalEntry } from '../models/JournalEntry.model'
import { JournalLine } from '../models/JournalLine.model'
import { Account } from '../models/Account.model'
import { Journal } from '../models/Journal.model'
import { Company } from '@buildlish/module-base'
import { SequenceService } from '@buildlish/core'
import {
  assertBalanced,
  getFxRate,
  resolveAccountByCode,
  resolveAccountByPurpose,
  resolveJournalByCode,
  round2,
  round6,
} from './PostingHelpers'
import type {
  JournalEntryResult,
  JournalEntrySpec,
  PostingContext,
  PostingRule,
} from './types'

// ─── Registry ───────────────────────────────────────────────────────────

const rules = new Map<string, PostingRule>()
let started = false
let unsubscribe: (() => void) | null = null

/** Register a rule. Idempotent — registering the same code twice replaces the previous handler. */
export function registerPostingRule(rule: PostingRule): void {
  rules.set(rule.code, rule)
}

export function unregisterPostingRule(code: string): boolean {
  return rules.delete(code)
}

export function listPostingRules(): PostingRule[] {
  return Array.from(rules.values()).sort(
    (a, b) => (a.priority ?? 100) - (b.priority ?? 100),
  )
}

// ─── Event dispatch ─────────────────────────────────────────────────────

function matchesEvent(ruleEvents: string[], event: string): boolean {
  for (const pat of ruleEvents) {
    if (pat === event) return true
    if (pat === '*') return true
    if (pat.endsWith(':*')) {
      const prefix = pat.slice(0, -1)               // 'sale:*' → 'sale:'
      if (event.startsWith(prefix)) return true
    }
  }
  return false
}

/**
 * Boot the posting engine. Subscribes to the eventBus firehose and routes
 * each event to all matching rules in priority order.
 *
 *   startPostingEngine()
 *
 * Safe to call multiple times — second call is a no-op.
 */
export function startPostingEngine(): void {
  if (started) return
  started = true

  const handler = async (payload: any) => {
    const event: string | undefined = payload?.event
    if (!event) return
    const matched = listPostingRules().filter((r) => matchesEvent(r.events, event))
    if (matched.length === 0) return

    const ctx: PostingContext = {
      event,
      tenantId: payload?.tenantId,
      userId: payload?.userId,
      traceparent: getActiveTraceparent(),
    }
    if (!ctx.tenantId) return                       // can't post without a tenant

    for (const rule of matched) {
      try {
        if (rule.matches && !(await TenantContext.runAsync({ tenantId: ctx.tenantId, userId: ctx.userId }, () => Promise.resolve(rule.matches!(payload.data ?? payload, ctx))))) {
          continue
        }
        await TenantContext.runAsync({ tenantId: ctx.tenantId, userId: ctx.userId }, async () => {
          const specs = await rule.build(payload.data ?? payload, ctx)
          for (const spec of specs) {
            await postEntry(spec, rule, ctx)
          }
        })
      } catch (err: any) {
        logger.error(`[posting] rule "${rule.code}" failed for ${event}: ${err?.message || err}`, err)
      }
    }
  }

  eventBus.on('*', handler)
  unsubscribe = () => eventBus.off('*', handler)
  logger.info(`[posting] engine started (${rules.size} rules registered)`)
}

export function stopPostingEngine(): void {
  if (!started) return
  unsubscribe?.()
  unsubscribe = null
  started = false
  logger.info('[posting] engine stopped')
}

export function isPostingEngineStarted(): boolean {
  return started
}

// ─── Posting ────────────────────────────────────────────────────────────

/**
 * Persist one JournalEntrySpec. Validates, fingerprints for idempotency,
 * resolves codes → ids, converts to company currency, writes the entry
 * and lines, and refreshes Account.realtimeBalance.
 *
 * Skips silently when an entry for the same (sourceModel, sourceRecordId,
 * ruleCode) was already posted — the engine is at-least-once safe.
 */
async function postEntry(
  spec: JournalEntrySpec,
  rule: PostingRule,
  ctx: PostingContext,
): Promise<JournalEntryResult> {
  if (!spec.lines || spec.lines.length === 0) {
    return { status: 'skipped', reason: 'no lines' }
  }

  // Idempotency — combine source + rule into the entry reference
  const fingerprint = `${rule.code}:${spec.sourceModel}:${spec.sourceRecordId}`
  const existing = await JournalEntry.findOne<{ id: string; name: string }>({
    sourceModel: spec.sourceModel,
    sourceRecordId: spec.sourceRecordId,
    reference: fingerprint,
  })
  if (existing) {
    return { status: 'skipped', reason: `already posted as ${existing.name}` }
  }

  // Resolve journal
  const journalId = await resolveJournalByCode(spec.journalCode)
  if (!journalId) {
    return { status: 'failed', error: `unknown journal: ${spec.journalCode}` }
  }
  const journal = await Journal.findById<any>(journalId)
  if (!journal) return { status: 'failed', error: `journal ${spec.journalCode} disappeared` }

  const entryCurrency = spec.currencyCode || journal.currencyCode || 'USD'

  // Company currency for double-currency posting
  let companyCurrency = entryCurrency
  if (journal.companyId) {
    const co = await Company.findById<any>(journal.companyId)
    if (co?.currencyCode) companyCurrency = co.currencyCode
  }

  // Resolve account references → ids and normalise amounts.
  // Resolution priority: accountId (literal) > accountCode > accountPurpose.
  const resolvedLines: any[] = []
  for (const line of spec.lines) {
    let accountId = line.accountId
    if (!accountId && line.accountCode) {
      const resolved = await resolveAccountByCode(line.accountCode)
      if (!resolved) {
        return { status: 'failed', error: `unknown account code: ${line.accountCode}` }
      }
      accountId = resolved
    }
    if (!accountId && line.accountPurpose) {
      const resolved = await resolveAccountByPurpose(line.accountPurpose, {
        companyId: journal.companyId,
        currencyCode: line.currencyCode || entryCurrency,
        partnerId: line.partnerId,
        productCategoryId: line.productCategoryId,
        branchId: line.branchId,
        departmentId: line.departmentId,
      })
      if (!resolved) {
        return { status: 'failed', error: `no AccountPurpose binding for "${line.accountPurpose}"` }
      }
      accountId = resolved
    }
    if (!accountId) {
      return { status: 'failed', error: 'line missing accountId, accountCode, or accountPurpose' }
    }
    resolvedLines.push({
      ...line,
      accountId,
      debit: Number(line.debit || 0),
      credit: Number(line.credit || 0),
      currencyCode: line.currencyCode || entryCurrency,
    })
  }

  // Balance check (per currency, in entry currency)
  try {
    assertBalanced(resolvedLines, entryCurrency)
  } catch (err: any) {
    return { status: 'failed', error: err.message }
  }

  const entryDate = spec.entryDate ? new Date(spec.entryDate) : new Date()
  const fxRate = await getFxRate(entryCurrency, companyCurrency, entryDate)

  // Sequence — uses the journal's prefix as the sequence code if available,
  // otherwise falls back to "acc.journal_entry".
  const sequenceCode = (journal.sequencePrefix || '').replace(/\W+/g, '_').toLowerCase() || 'acc.journal_entry'
  let entryName: string
  try {
    entryName = await SequenceService.getNext(sequenceCode, { companyId: journal.companyId })
  } catch {
    // Fallback when no sequence row exists — use a timestamp-suffixed default
    entryName = `${journal.code}/${entryDate.getFullYear()}/${Date.now().toString(36).toUpperCase()}`
  }

  // Compute totals
  const totalDebit = round2(resolvedLines.reduce((s, l) => s + l.debit, 0))
  const totalCredit = round2(resolvedLines.reduce((s, l) => s + l.credit, 0))

  // Persist entry
  const entry = await JournalEntry.create<any>({
    name: entryName,
    reference: fingerprint,
    narration: spec.narration,
    journalId,
    companyId: journal.companyId,
    entryDate,
    postedAt: new Date(),
    postedById: ctx.userId,
    state: 'posted',
    sourceModel: spec.sourceModel,
    sourceRecordId: spec.sourceRecordId,
    currencyCode: entryCurrency,
    totalDebit,
    totalCredit,
  })

  // Persist lines + refresh account balances in the same logical unit
  for (const line of resolvedLines) {
    const debitCompany = round6(line.debit * fxRate)
    const creditCompany = round6(line.credit * fxRate)
    await JournalLine.create<any>({
      entryId: entry.id,
      journalId,
      companyId: journal.companyId,
      entryDate,
      accountId: line.accountId,
      description: line.description,
      currencyCode: line.currencyCode,
      debit: line.debit,
      credit: line.credit,
      companyCurrencyCode: companyCurrency,
      debitCompany,
      creditCompany,
      fxRate,
      partnerId: line.partnerId,
      projectId: line.projectId,
      departmentId: line.departmentId,
      branchId: line.branchId,
      productVariantId: line.productVariantId,
      campaignId: line.campaignId,
      analyticAccountId: line.analyticAccountId,
      customDims: line.customDims,
      taxId: line.taxId,
      taxBase: line.taxBase,
      sourceModel: spec.sourceModel,
      sourceRecordId: spec.sourceRecordId,
    })

    // Realtime running balance — refresh in same tenant context
    await refreshAccountBalance(line.accountId, debitCompany, creditCompany)
  }

  await eventBus.publish('accounting:posted', {
    entryId: entry.id,
    entryName,
    journalCode: journal.code,
    totalDebit,
    totalCredit,
    sourceModel: spec.sourceModel,
    sourceRecordId: spec.sourceRecordId,
    ruleCode: rule.code,
  }, { tenantId: ctx.tenantId, userId: ctx.userId })

  return { status: 'posted', entryId: entry.id, entryName }
}

async function refreshAccountBalance(
  accountId: string,
  addDebitCompany: number,
  addCreditCompany: number,
): Promise<void> {
  const acc = await Account.findById<any>(accountId)
  if (!acc) return
  const debit = Number(acc.debitTotal || 0) + addDebitCompany
  const credit = Number(acc.creditTotal || 0) + addCreditCompany
  await Account.update(accountId, {
    debitTotal: round6(debit),
    creditTotal: round6(credit),
    realtimeBalance: round6(debit - credit),
    lastEntryAt: new Date(),
  })
}

/**
 * Direct API for non-event-driven callers (e.g. an admin "force-post" button).
 * Same validation + idempotency as the event-driven path.
 */
export async function postOne(
  spec: JournalEntrySpec,
  rule: Pick<PostingRule, 'code'>,
  ctx: PostingContext,
): Promise<JournalEntryResult> {
  return TenantContext.runAsync({ tenantId: ctx.tenantId, userId: ctx.userId }, () =>
    postEntry(spec, rule as PostingRule, ctx),
  )
}
