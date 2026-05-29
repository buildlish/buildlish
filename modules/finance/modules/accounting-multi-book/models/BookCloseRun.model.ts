import { BaseModel, Model } from '@buildlish/core'

/**
 * BookCloseRun — one book's close for a period. Independent per book
 * (tax book may close after IFRS book). Composes with accounting-close
 * for the underlying checklist.
 */
@Model({
  tableName: 'acc_book_close_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BookCloseRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    bookId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_books', field: 'id', onDelete: 'RESTRICT' } },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },
    closeRunId: { type: 'uuid', reference: { table: 'acc_close_runs', field: 'id', onDelete: 'SET NULL' } },          // links to accounting-close

    periodStartDate: { type: 'date', required: true },
    periodEndDate: { type: 'date', required: true },

    state: {
      type: 'enum',
      enumName: 'acc_book_close_run_state_enum',
      enum: ['draft', 'in_progress', 'soft_closed', 'hard_closed', 'reopened', 'cancelled'],
      required: true,
      default: 'draft',
    },
    softClosedAt: { type: 'datetime' },
    hardClosedAt: { type: 'datetime' },
    closedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    metrics: { type: 'jsonb' },                                                  // book-specific output metrics
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['bookId', 'periodEndDate'] },
    { columns: ['state'] },
  ]
}
