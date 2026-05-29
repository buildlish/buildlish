import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Journal Entry — header that groups balanced JournalLines.
 *
 *   Invariant: sum(lines.debit) == sum(lines.credit) per currency at
 *   the moment the entry transitions from `draft` → `posted`.
 *
 *   Posted entries are immutable. Reversals are NEW entries that
 *   credit what the original debited (and vice versa) — never delete.
 */
@Model({
  tableName: 'acc_journal_entries',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JournalEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // 'SAL/2024/00001'
    reference: { type: 'string', length: 200 },                              // external ref
    narration: { type: 'text' },                                             // human description

    journalId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_journals', field: 'id', onDelete: 'RESTRICT' },
    },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'RESTRICT' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    entryDate: { type: 'date', required: true },
    postedAt: { type: 'datetime' },
    postedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'acc_entry_state_enum',
      enum: ['draft', 'posted', 'reversed', 'cancelled'],
      default: 'draft',
      required: true,
    },

    reversesId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },                                            // if this entry reverses another
    reversedById: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },                                          // if this entry was reversed

    // Source document (sales order, invoice, stock move, bank statement line, ...)
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },

    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    totalDebit: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalCredit: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // AI hooks — agents tag entries with anomaly scores / category guesses
    aiAnomalyScore: { type: 'decimal', precision: 5, scale: 2 },
    aiSuggestedCategoryId: { type: 'uuid', reference: { table: 'acc_account_types', field: 'id', onDelete: 'SET NULL' } },
    aiNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['journalId'] },
    { columns: ['periodId'] },
    { columns: ['entryDate'] },
    { columns: ['state'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['reversesId'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // draft → posted (immutable after this) → reversed | cancelled.
  // Posting validates that sum(debit) == sum(credit) per currency.

  static async actionPost(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state !== 'draft') continue
      // Optimistic balance check — the posting engine re-validates.
      if (Number(e.totalDebit || 0) !== Number(e.totalCredit || 0)) {
        return { effect: 'notification' as const, message: `Entry ${e.name} unbalanced (Dr ${e.totalDebit} ≠ Cr ${e.totalCredit})`, type: 'error' as const }
      }
      await (this as any).update(id, { state: 'posted', postedAt: new Date() })
      eventBus.emit('journal:posted', { id, ...e, state: 'posted' })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries posted`, type: 'success' as const }
  }

  static async actionReverse(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state !== 'posted') continue
      await (this as any).update(id, { state: 'reversed' })
      eventBus.emit('journal:reversed', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries reversed`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'posted') {
        return { effect: 'notification' as const, message: `Cannot cancel posted entry — reverse it instead`, type: 'error' as const }
      }
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('journal:cancelled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries cancelled`, type: 'warning' as const }
  }

  static async actionResetToDraft(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state !== 'cancelled') continue
      await (this as any).update(id, { state: 'draft' })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries reset to draft`, type: 'info' as const }
  }
}
