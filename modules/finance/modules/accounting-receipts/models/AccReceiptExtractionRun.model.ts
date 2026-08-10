import { BaseModel, Model } from '@buildlish/core'

/**
 * AccReceiptExtractionRun — one OCR + LLM extraction attempt on one
 * receipt. Multiple runs can exist per receipt (retry with a better
 * model, upgrade after prompt improvement, reprocess after image
 * re-scan). Points at the standard `ai_runs` row for token/cost
 * accounting and at the `ai_suggestions` emitted.
 *
 * The generic `ai_insight_extractors` row (in the ai module) defines
 * the extractor recipe; this row is one execution of it against one
 * receipt.
 */
@Model({
  tableName: 'acc_receipt_extraction_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One OCR + LLM extraction run on a receipt — Points at ai_runs for cost, ai_suggestions for the proposed outcome.',
    module: 'accounting-receipts',
    nameField: 'code',
    summaryFields: ['code', 'receiptId', 'state', 'extractorKind', 'confidenceOverall', 'durationSeconds', 'costUsd'],
  },
})
export class AccReceiptExtractionRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    receiptId: { type: 'uuid', required: true, reference: { table: 'acc_receipts', field: 'id', onDelete: 'CASCADE' } },

    aiRunId: { type: 'uuid', reference: { table: 'ai_runs', field: 'id', onDelete: 'SET NULL' } },
    aiInsightExtractorId: { type: 'uuid', reference: { table: 'ai_insight_extractors', field: 'id', onDelete: 'SET NULL' } },
    skillCode: { type: 'string', length: 100, default: 'ai.skill.extract_receipt' },
    agentCode: { type: 'string', length: 100, default: 'ai.agent.receipts_copilot' },

    extractorKind: {
      type: 'enum',
      enumName: 'acc_receipt_extraction_run_kind_enum',
      enum: ['ocr_only', 'ocr_plus_llm', 'llm_multimodal_vision', 'llm_multimodal_vision_plus_rules', 'template_matching', 'human_manual_entry', 'hybrid'],
      required: true,
      default: 'llm_multimodal_vision_plus_rules',
    },
    ocrEngine: {
      type: 'enum',
      enumName: 'acc_receipt_extraction_run_ocr_engine_enum',
      enum: ['tesseract', 'aws_textract', 'gcp_document_ai', 'azure_form_recognizer', 'mindee', 'nanonets', 'klippa', 'rossum', 'veryfi', 'anthropic_vision', 'openai_vision', 'gemini_vision', 'none'],
    },
    llmModel: { type: 'string', length: 100 },
    llmProvider: { type: 'string', length: 60 },
    imagePreprocessingAppliedJson: { type: 'jsonb' },

    triggerKind: {
      type: 'enum',
      enumName: 'acc_receipt_extraction_run_trigger_kind_enum',
      enum: ['first_receive', 'user_retry', 'admin_reprocess', 'bulk_reprocess', 'policy_reextract', 'accuracy_experiment'],
      default: 'first_receive',
    },

    state: {
      type: 'enum',
      enumName: 'acc_receipt_extraction_run_state_enum',
      enum: ['queued', 'running', 'ocr_done', 'llm_done', 'succeeded', 'partially_succeeded', 'failed', 'timeout', 'cancelled', 'quarantined_low_confidence'],
      required: true,
      default: 'queued',
    },
    startedAt: { type: 'datetime' },
    finishedAt: { type: 'datetime' },
    durationSeconds: { type: 'integer' },
    pagesProcessed: { type: 'integer' },
    ocrCharCount: { type: 'integer' },

    /** Outputs — the emitted proposal(s) and quality metrics. */
    emittedSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    emittedSuggestionIdsJson: { type: 'jsonb' },
    extractedLinesJson: { type: 'jsonb' },
    extractedFieldsJson: { type: 'jsonb' },
    confidenceOverall: { type: 'decimal', precision: 4, scale: 3 },
    confidencePerFieldJson: { type: 'jsonb' },
    missingFieldsJson: { type: 'jsonb' },
    warningsJson: { type: 'jsonb' },
    coveragePct: { type: 'decimal', precision: 5, scale: 2 },

    /** Cost accounting — mirrors ai_runs for fast queries. */
    tokensPromptUsed: { type: 'integer' },
    tokensCompletionUsed: { type: 'integer' },
    tokensCacheUsed: { type: 'integer' },
    costUsd: { type: 'decimal', precision: 12, scale: 6 },
    perPageCostUsd: { type: 'decimal', precision: 12, scale: 6 },

    errorMessage: { type: 'string', length: 1000 },
    errorCode: { type: 'string', length: 100 },
    parametersJson: { type: 'jsonb' },
    replayOfRunId: { type: 'uuid', reference: { table: 'acc_receipt_extraction_runs', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['receiptId', 'startedAt'] },
    { columns: ['state', 'startedAt'] },
    { columns: ['aiRunId'] },
    { columns: ['skillCode', 'state'] },
  ]
}
