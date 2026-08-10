import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeReport — an AI-generated document grounded in the
 * graph.
 *
 * Distinguished from a free-form entry by:
 *   • `template` — the prompt + section structure used to produce
 *     it; lets reports regenerate against fresh data
 *   • `groundedNodeIds` — every node cited in the report body
 *     (parser fills these so we can show "based on these 14
 *     entries" + render the underlying graph slice)
 *   • `dataSnapshot` — frozen tool results the report relied on,
 *     for reproducibility
 *
 * Reports live in the graph just like entries — they get a
 * `knowledge_nodes` row with `type='report'`, and `derived_from`
 * edges to every grounding node. That makes them browsable in the
 * graph view AND lets the AI cite past reports when generating
 * new ones ("the Q2 renewal forecast was 12% off — let me check
 * what assumption changed").
 */
@Model({
  tableName: 'knowledge_reports',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgeReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    title: { type: 'string', length: 200, required: true },
    slug: { type: 'string', length: 200, unique: true },
    summary: { type: 'text' },

    /** Render type — drives the viewer. `markdown` is the default.
     *  `dashboard` reports embed live widgets that re-query on
     *  open. `pdf` reports are frozen exports. */
    format: {
      type: 'enum',
      enumName: 'knowledge_report_format',
      enum: ['markdown', 'dashboard', 'pdf'],
      default: 'markdown',
    },

    body: { type: 'text' },

    /** The template / prompt the AI used. Re-running this against
     *  fresh data produces a new report; the old report stays as
     *  a snapshot. */
    template: { type: 'jsonb' },

    /** Nodes cited in the body — drives "what is this based on?"
     *  + grounds the graph viz's "report neighborhood" slice. */
    groundedNodeIds: { type: 'array', arrayType: 'uuid' },

    /** Frozen tool results from the generation run.
     *  Each: { tool, args, result, at }. Enables exact replay. */
    dataSnapshot: { type: 'jsonb' },

    /** What kind of report is this? — drives the viewer's
     *  default tabs and the AI's regeneration cadence. */
    kind: {
      type: 'enum',
      enumName: 'knowledge_report_kind',
      enum: [
        'weekly',
        'monthly',
        'quarterly',
        'ad_hoc',
        'incident',
        'forecast',
        'review',
      ],
      default: 'ad_hoc',
    },

    /** Status of this snapshot. Frozen reports never auto-refresh. */
    status: {
      type: 'enum',
      enumName: 'knowledge_report_status',
      enum: ['draft', 'published', 'frozen', 'archived'],
      default: 'draft',
    },

    /** Provenance — `user_<id>` for human, `agent_<code>` for AI. */
    authorRef: { type: 'string', length: 100 },
    /** When the underlying data was sampled. */
    dataAsOf: { type: 'datetime' },

    /** Pin to the dashboard sidebar — capped at 6 per tenant
     *  (enforced server-side). */
    pinned: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['kind'] },
    { columns: ['status'] },
    { columns: ['pinned'] },
  ]
}
