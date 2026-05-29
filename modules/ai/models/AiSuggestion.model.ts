import { BaseModel, Model } from '@buildlish/core'

/**
 * AiSuggestion — a single AI proposal awaiting human verdict, anchored
 * to *any* record in *any* registered model.
 *
 * This is the Rima-style "decision trace" pattern made horizontal: the
 * accountant categorising an invoice, the salesperson re-tagging a
 * lead, the HR manager approving a leave request — all flow through
 * the same table. Because the subject is `(subjectModel, subjectId)`,
 * every Buildlish module gets the learning loop for free without per-
 * module code.
 *
 * Lifecycle:
 *
 *   pending  → an agent run produced a proposal but didn't apply it
 *   accepted → human pressed accept; the system applies the proposal
 *              and writes a high-confidence preference memory
 *   modified → human edited then accepted; we store BOTH the original
 *              proposal AND the modified one so the agent can learn
 *              from the delta ("you usually adjust X by Y")
 *   rejected → human declined; writes a low-confidence avoidance memory
 *              ("don't do this for this kind of record")
 *   expired  → no verdict within the TTL window
 *
 * The `kind` field is what the proposal IS (categorize, set-fields,
 * extract, summarize, suggest-action, route, etc.) — gives downstream
 * analytics a way to slice "what kinds of decisions are we getting
 * wrong" without parsing the proposal blob.
 *
 * Why this isn't just on AiRun: a single run can produce N
 * suggestions, each with independent verdicts. Modelling them as
 * their own rows keeps the queue + analytics clean and lets
 * suggestion_verdict be the smallest possible side-effect surface.
 */
@Model({
  tableName: 'ai_suggestions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A single AI proposal on a record awaiting human verdict. Generic across all models — the learning loop for the whole ERP.',
    module: 'ai',
    nameField: 'summary',
    summaryFields: ['subjectModel', 'subjectId', 'kind', 'status', 'confidence', 'verdictedAt'],
  },
})
export class AiSuggestion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Provenance ──
    runId: { type: 'uuid', reference: { table: 'ai_runs', onDelete: 'SET NULL' }, help: 'AiRun that produced this suggestion.' },
    agentCode: { type: 'string', length: 100 },
    skillCode: { type: 'string', length: 100 },

    // ── Subject — *any* model/record ──
    subjectModel: { type: 'string', required: true, length: 100, help: 'Any registered table (companies, invoices, leads, employees, custom modules...).' },
    subjectId: { type: 'uuid', required: true },

    // ── Proposal ──
    kind: {
      type: 'enum',
      enum: ['categorize', 'set_fields', 'extract', 'summarize', 'suggest_action', 'route', 'classify', 'link', 'other'],
      required: true,
    },
    summary: { type: 'string', length: 300, help: 'One-line explanation shown in the review queue.' },
    proposal: { type: 'jsonb', required: true, help: 'The actual suggested change — shape depends on kind.' },
    explanation: { type: 'text', help: 'Why the agent suggested this. Shown to the human in the review queue.' },

    confidence: { type: 'decimal', default: 0.5, help: '0..1 — agent\'s self-reported confidence; drives queue ordering and auto-apply thresholds.' },

    // ── Lifecycle ──
    status: {
      type: 'enum',
      enum: ['pending', 'accepted', 'modified', 'rejected', 'expired', 'auto_applied'],
      default: 'pending',
      required: true,
    },

    expiresAt: { type: 'timestamptz', help: 'When pending suggestions become stale (default: 30 days).' },

    // ── Verdict ──
    verdictedBy: { type: 'uuid', reference: { table: 'users', onDelete: 'SET NULL' } },
    verdictedAt: { type: 'timestamptz' },
    verdictNote: { type: 'text', help: 'Optional reason from the human — used as training signal text.' },
    modifiedProposal: { type: 'jsonb', help: 'When status=modified, the user-edited version of the proposal. The delta between proposal and modifiedProposal is the strongest learning signal we get.' },

    /** Pointer to the AiMemory row written when verdict landed. Lets us
     *  navigate from a suggestion to the institutional-memory entry
     *  the system actually learned from it. */
    learnedMemoryId: { type: 'uuid', reference: { table: 'ai_memories', onDelete: 'SET NULL' } },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['subjectModel', 'subjectId'] },
    { columns: ['status', 'subjectModel'] },
    { columns: ['status', 'confidence'] },
    { columns: ['agentCode'] },
    { columns: ['runId'] },
    { columns: ['verdictedBy'] },
  ]
}
