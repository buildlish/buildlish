import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentTargetMapping — data-driven bridge from extracted Document
 * field values to columns on any target model.
 *
 * One row declares: "when a Document of type X is processed, write its
 * extracted field values into the linked row of table Y, mapping
 * `fieldKey` → `targetColumn`." The runner ([src/targetMapping.ts])
 * picks rows up after `documents:extraction_completed`, after explicit
 * `documents.attach()`, or via the manual SDK call.
 *
 * Lives in documents (not finance, not hrms) because the contract is
 * cross-cutting — every consuming module ships its own mapping rows in
 * its `data/document_target_mappings.ts` seed and lets the documents
 * engine materialise them.
 *
 *   - Accounting:  invoice_pdf       → acc_invoices
 *                  bank_statement    → acc_bank_statements
 *   - HRMS:        passport          → hr_employees
 *                  employment_contract → hr_employment_contracts
 *   - CRM:         business_card     → crm_leads (new row)
 *                  trade_license     → contacts
 *
 * The target record is resolved by `linkStrategy`:
 *   - 'attachment'   — use DocumentAttachment.relatedRecordId for this
 *                      targetModel (preferring isPrimary). This is the
 *                      common case when a doc is attached to a known row.
 *   - 'field_match'  — SELECT WHERE matchColumn = fields[matchFieldKey].
 *                      For "look up the invoice by invoice_number we just
 *                      extracted" style flows.
 *   - 'parent_record'— walk an attachment chain (rare).
 *
 *   `mode` controls write semantics:
 *   - 'update'           — only update an existing target row; skip if
 *                          not found.
 *   - 'create'           — always create a new row; never update.
 *   - 'create_or_update' — find-or-create.
 *   - 'staging'          — write to a proposals table (doc_target_proposals,
 *                          managed by the runner) for admin approval.
 *
 *   `requireApproval=true` forces 'staging' mode regardless of `mode`,
 *   so high-risk targets (GL postings, payroll changes) never write
 *   silently.
 */
@Model({
  tableName: 'doc_target_mappings',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentTargetMapping extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, unique: true, length: 100 },         // 'invoice_pdf_to_acc_invoices'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ─── Source side ───────────────────────────────────────────────
    documentTypeId: { type: 'uuid', required: true, reference: { table: 'doc_types', field: 'id', onDelete: 'CASCADE' } },
    documentTypeCode: { type: 'string', length: 80 },                            // denorm

    // ─── Target side ───────────────────────────────────────────────
    targetModel: { type: 'string', required: true, length: 100 },                // 'acc_invoices', 'hr_employees', …
    targetLabel: { type: 'string', length: 200 },                                // human label for the admin UI

    // ─── Write semantics ───────────────────────────────────────────
    mode: {
      type: 'enum',
      enumName: 'doc_target_mapping_mode_enum',
      enum: ['update', 'create', 'create_or_update', 'staging'],
      required: true,
      default: 'update',
    },

    // Where the runner fires
    trigger: {
      type: 'enum',
      enumName: 'doc_target_mapping_trigger_enum',
      enum: ['on_extraction', 'on_attach', 'manual', 'on_validation_passed'],
      default: 'on_extraction',
      required: true,
    },

    // ─── Target record resolution ──────────────────────────────────
    linkStrategy: {
      type: 'enum',
      enumName: 'doc_target_mapping_link_strategy_enum',
      enum: ['attachment', 'field_match', 'parent_record', 'always_new'],
      required: true,
      default: 'attachment',
    },
    matchColumn: { type: 'string', length: 100 },                                // for 'field_match'
    matchFieldKey: { type: 'string', length: 100 },                              // which Document field carries the lookup
    /**
     * Optional attachment filter for 'attachment' strategy:
     *   { relationKind: 'invoice_pdf', preferPrimary: true }
     */
    attachmentFilter: { type: 'jsonb' },

    // ─── Column map: the actual fieldKey → column wiring ───────────
    columnMap: { type: 'jsonb', required: true },
    /**
     * [
     *   { targetColumn: 'name',         fieldKey: 'invoice_number', required: true },
     *   { targetColumn: 'invoiceDate',  fieldKey: 'invoice_date',   transform: 'as_iso_date' },
     *   { targetColumn: 'untaxedAmount',fieldKey: 'subtotal',       transform: 'as_decimal' },
     *   { targetColumn: 'currencyCode', fieldKey: 'currency',       transform: 'upper' },
     *   { targetColumn: 'state',        constant: 'draft' },
     * ]
     *
     * Each entry may carry:
     *   - targetColumn   (required)
     *   - fieldKey       (mutually exclusive with `constant` / `template`)
     *   - constant       (literal value)
     *   - template       ('${invoice_number} — ${vendor_name}')
     *   - transform      ('as_iso_date'|'as_decimal'|'as_integer'|'as_boolean'|'upper'|'lower'|'trim')
     *   - required       (skip the entire mapping if missing)
     *   - default        (fallback when the source value is null/undefined)
     */

    // ─── Child-table fan-out (line items, transactions, dependents) ─
    childMaps: { type: 'jsonb' },
    /**
     * [{
     *   sourceArrayFieldKey: 'line_items',       // Document field that holds an array
     *   targetChildModel:    'acc_invoice_lines',
     *   parentColumn:        'invoiceId',        // FK on the child row → target row id
     *   columnMap: [
     *     { targetColumn: 'description', fieldKey: 'description' },
     *     { targetColumn: 'quantity',    fieldKey: 'quantity', transform: 'as_decimal' },
     *     { targetColumn: 'unitPrice',   fieldKey: 'unit_price', transform: 'as_decimal' },
     *   ],
     *   wipeBeforeWrite: true,                   // delete prior child rows on update
     * }]
     */

    // ─── Safety / governance ───────────────────────────────────────
    requireValidationPassed: { type: 'boolean', default: true },
    requireConfidenceMin: { type: 'decimal', precision: 5, scale: 4 },           // skip fields below this confidence
    requireApproval: { type: 'boolean', default: false },                        // force 'staging' regardless of mode
    onConflict: {
      type: 'enum',
      enumName: 'doc_target_mapping_on_conflict_enum',
      enum: ['overwrite', 'skip_if_set', 'fail'],
      default: 'skip_if_set',                                                    // protect manually-edited targets
    },

    // ─── Lifecycle ─────────────────────────────────────────────────
    isActive: { type: 'boolean', default: true, required: true },
    isSystem: { type: 'boolean', default: false },
    sequence: { type: 'integer', default: 100 },
    ownerModuleCode: { type: 'string', length: 60 },                             // 'accounting', 'hrms', …

    // ─── Telemetry ─────────────────────────────────────────────────
    runCount: { type: 'integer', default: 0 },
    successCount: { type: 'integer', default: 0 },
    failureCount: { type: 'integer', default: 0 },
    lastRunAt: { type: 'timestamptz' },
    lastErrorMessage: { type: 'string', length: 1000 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['documentTypeId', 'isActive'] },
    { columns: ['documentTypeCode'] },
    { columns: ['targetModel'] },
    { columns: ['trigger'] },
    { columns: ['ownerModuleCode'] },
  ]

  // ─── Server actions ─────────────────────────────────────────────

  /**
   * Dry-run a mapping against the most recent ready document of its
   * type — preview the payload that WOULD be written, without touching
   * the target table or queueing a proposal.
   *
   * Surfaces the result as a notification body so admins can sanity-
   * check column wiring while iterating on a mapping. Drops a record
   * into doc_target_proposals with `state='superseded'` so the result
   * is also browsable from the queue.
   */
  static async actionTestMapping(ids: string[]) {
    const id = ids[0]
    if (!id) return { effect: 'notification' as const, type: 'warning', title: 'No mapping', message: 'Select a mapping to test.' }
    const mapping: any = await this.findById(id)
    if (!mapping) return { effect: 'notification' as const, type: 'danger', title: 'Mapping not found', message: id }

    const { ModelRegistry } = await import('@buildlish/core')
    const Doc = ModelRegistry.get('doc_documents')
    if (!Doc) return { effect: 'notification' as const, type: 'danger', title: 'No documents model', message: 'doc_documents not registered' }

    const candidates: any[] = await Doc.findAll({
      where: { typeId: mapping.documentTypeId, processingState: 'ready' },
      orderBy: ['-updatedAt'],
      limit: 1,
    } as any).catch(() => [])
    const doc = candidates[0]
    if (!doc) return {
      effect: 'notification' as const,
      type: 'info',
      title: 'No sample document',
      message: `No ready documents of type ${mapping.documentTypeCode || mapping.documentTypeId} to test against.`,
    }

    const { applyTargetMappings } = await import('../src/targetMapping')
    const original = { mode: mapping.mode, requireApproval: mapping.requireApproval }
    try {
      await this.update(id, { mode: 'staging', requireApproval: true })
      const result = await applyTargetMappings(doc.id, { trigger: 'manual', targetModelHint: mapping.targetModel })
      const matchedDetail = result.details.find((d) => d.mappingCode === mapping.code)
      return {
        effect: 'notification' as const,
        type: matchedDetail?.outcome === 'staged' ? 'success' : 'warning',
        title: `Dry-run on ${doc.name || doc.id.slice(0, 8)}`,
        message: matchedDetail
          ? `Outcome: ${matchedDetail.outcome}${matchedDetail.reason ? ` (${matchedDetail.reason})` : ''}. See Proposals queue for the staged payload.`
          : `Mapping did not match — applied=${result.applied} staged=${result.staged} skipped=${result.skipped} failed=${result.failed}`,
      }
    } finally {
      await this.update(id, original).catch(() => {})
    }
  }
}
