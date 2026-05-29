import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * CrmLead — the central entity. One table holds both unqualified
 * "leads" and qualified "opportunities" — Odoo's proven model — so a
 * lead becoming an opportunity is just a `type` flip (no copy, no
 * losing history). The whole pipeline kanban hangs off this table.
 *
 * Universal field set drawn from Salesforce, Monday, Odoo and Twenty:
 *   • contact / company link (via contacts table — single source of truth)
 *   • free-text contact fields for raw inbound leads not yet promoted
 *     to a real contact (no premature foreign keys for cold leads)
 *   • monetary fields with currency
 *   • UTM-style attribution (source, campaign, medium)
 *   • activity heartbeat (nextActivityAt) for "stale deal" reports
 *   • probability + automated score for forecasting
 *   • lifecycle dates so day-to-assign / day-to-close drop out trivially
 */
@Model({
  tableName: 'crm_leads',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  // Reference for the SkillContext layering pattern — when an agent
  // looks up `crm_leads` via `model_context`, it gets the prose here
  // PLUS per-field semantics PLUS module services PLUS the
  // `modules/crm/ai/AGENTS.md` domain prompt (when present). Copy
  // this shape into other models to onboard them.
  ai: {
    description: 'A sales lead or opportunity in the CRM pipeline. Promote a lead to opportunity via the dedicated action; the lifecycle stages are owned by `crm_pipelines` and `crm_stages`.',
    module: 'crm',
    nameField: 'name',
    summaryFields: ['name', 'type', 'stageId', 'expectedRevenue', 'probability', 'dateClosed'],
    approvalRequired: ['delete'],
    fields: {
      name: {
        description: 'Human-readable deal title shown in lists and notifications.',
        examples: ['Acme Co — annual SaaS', 'Apt 4B sale', 'Series A — XYZ'],
        ownerRole: 'sales_rep',
      },
      type: {
        description: 'Distinguishes a raw lead from a qualified opportunity. Promotion is via the `convert_to_opportunity` action, not a direct write.',
        examples: ['lead', 'opportunity'],
        computed: false,
        triggers: ['stage transition rules; pipeline analytics segmentation'],
      },
      priority: {
        description: 'Triage signal — high/urgent records surface in the team\'s queue first.',
        ownerRole: 'sales_rep',
        examples: ['low', 'normal', 'high', 'urgent'],
      },
      expectedRevenue: {
        description: 'Forecasted deal size in the lead\'s currency.',
        valueSemantics: 'positive number; combine with `probability` for weighted forecast.',
        ownerRole: 'sales_rep',
        danger: 'caution',
      },
      probability: {
        description: 'Self-reported win likelihood (0–100). Used in pipeline weighted forecasts.',
        valueSemantics: 'integer 0..100; 100 = won, 0 = lost. Setting to 100 or 0 is equivalent to closing the deal.',
        triggers: ['probability=100 marks the deal as won and may close it; 0 marks as lost'],
        danger: 'caution',
        examples: [10, 50, 100],
      },
      stageId: {
        description: 'Current funnel stage. Stage transitions can fire workflow policies and update probability.',
        triggers: ['workflow_lead_stage_changed; auto-update probability when stage has a default'],
        ownerRole: 'sales_rep',
      },
      dateClosed: {
        description: 'When the deal was won or lost. Setting this transitions the lead into a closed state.',
        triggers: ['removes the lead from open-pipeline filters; recorded for win-rate reports'],
        danger: 'caution',
      },
      lostReasonId: {
        description: 'Required when marking the deal lost (probability=0). Used by lost-deal analytics.',
        ownerRole: 'sales_rep',
      },
      ownerId: {
        description: 'Internal sales rep accountable for the deal. Drives "My pipeline" filters and reminder cron jobs.',
        ownerRole: 'sales_manager',
      },
    },
  },
})
export class CrmLead extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    name:        { type: 'string', required: true, length: 200,
                   help: 'Deal title — "Acme — annual subscription", "Apt 4B sale", …' },
    reference:   { type: 'string', length: 80, unique: true,
                   help: 'Sequence-assigned reference (CRM-00012)' },
    description: { type: 'text' },

    type: {
      type: 'enum',
      enumName: 'crm_lead_type_enum',
      enum: ['lead', 'opportunity'],
      default: 'lead',
      required: true,
      help: 'Promote with the "Convert to opportunity" action',
    },

    priority: {
      type: 'enum',
      enumName: 'crm_lead_priority_enum',
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },

    // ── Pipeline ──
    pipelineId: { type: 'uuid',
                  reference: { table: 'crm_pipelines', field: 'id', onDelete: 'SET NULL' } },
    stageId:    { type: 'uuid',
                  reference: { table: 'crm_stages', field: 'id', onDelete: 'SET NULL' } },
    teamId:     { type: 'uuid',
                  reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },
    ownerId:    { type: 'uuid',
                  reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
                  help: 'The salesperson responsible for this deal' },

    // Stable position inside a kanban column for manual sort.
    position: { type: 'decimal', precision: 18, scale: 6, default: 0 },

    // ── Parties ──
    // Linked records when known…
    contactId: { type: 'uuid',
                 reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                 help: 'Primary person (individual contact)' },
    companyId: { type: 'uuid',
                 reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                 help: 'Account / company (a contact with kind = company)' },

    // …raw fields for cold leads where the contact does not yet exist.
    contactName:  { type: 'string', length: 200 },
    companyName:  { type: 'string', length: 200 },
    jobTitle:     { type: 'string', length: 120 },
    email:        { type: 'email' },
    phone:        { type: 'phone' },
    mobile:       { type: 'phone' },
    website:      { type: 'url' },

    // ── Address (optional, for field-sales / real-estate use cases) ──
    addressLine1: { type: 'string', length: 200 },
    addressLine2: { type: 'string', length: 200 },
    city:         { type: 'string', length: 120 },
    state:        { type: 'string', length: 120 },
    postalCode:   { type: 'string', length: 20 },
    countryId:    { type: 'uuid',
                    reference: { table: 'countries', field: 'id', onDelete: 'SET NULL' } },

    // ── Money ──
    expectedRevenue:  { type: 'decimal', precision: 18, scale: 2, default: 0 },
    recurringRevenue: { type: 'decimal', precision: 18, scale: 2, default: 0,
                        help: 'MRR / ARR component, if any — adds to expectedRevenue forecast' },
    recurringInterval: {
      type: 'enum',
      enumName: 'crm_lead_recurring_enum',
      enum: ['none', 'monthly', 'quarterly', 'yearly'],
      default: 'none',
    },
    currencyId:       { type: 'uuid',
                        reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // ── Forecasting ──
    probability:          { type: 'decimal', precision: 5, scale: 2, default: 10,
                            help: 'Manual win % — defaults to the stage probability' },
    automatedProbability: { type: 'decimal', precision: 5, scale: 2,
                            help: 'Read-only AI/heuristic score computed by background job' },

    // ── Attribution (UTM-ish) ──
    sourceId:   { type: 'uuid',
                  reference: { table: 'ops_utm_sources', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid',
                  reference: { table: 'ops_utm_campaigns', field: 'id', onDelete: 'SET NULL' } },
    mediumId:   { type: 'uuid',
                  reference: { table: 'ops_utm_mediums', field: 'id', onDelete: 'SET NULL' } },
    medium: {
      type: 'enum',
      enumName: 'crm_lead_medium_enum',
      enum: ['email', 'social', 'search', 'display', 'event', 'referral', 'direct', 'phone', 'other'],
    },
    referredBy: { type: 'string', length: 200 },

    // ── Classification ──
    tags: { type: 'jsonb', help: 'Array of crm_tags ids' },

    // ── Lifecycle dates ──
    dateOpen:        { type: 'timestamptz',
                       help: 'Stamped when the lead is first assigned to an owner' },
    dateClosed:      { type: 'timestamptz',
                       help: 'Stamped on transition into a won OR lost stage' },
    dateDeadline:    { type: 'date',
                       help: 'Expected close date — drives forecast bucket' },
    dateLastStage:   { type: 'timestamptz',
                       help: 'Last time stageId changed — used for "stale" reports' },
    dateConverted:   { type: 'timestamptz',
                       help: 'When type flipped from lead to opportunity' },

    // ── Activity heartbeat ──
    nextActivityAt:   { type: 'timestamptz', index: true },
    nextActivityKind: { type: 'string', length: 40,
                        help: 'Denormalised "call / meeting / email" for the kanban card' },

    // ── Outcome ──
    lostReasonId: { type: 'uuid',
                    reference: { table: 'crm_lost_reasons', field: 'id', onDelete: 'SET NULL' } },
    lostNote:     { type: 'text' },
    wonNote:      { type: 'text' },

    // ── Soft ──
    color:    { type: 'color' },
    notes:    { type: 'text' },
    metadata: { type: 'jsonb' },

    // ── Lifecycle ──
    isActive: { type: 'boolean', default: true, index: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['type', 'isActive'] },
    { columns: ['pipelineId', 'stageId'] },
    { columns: ['ownerId'] },
    { columns: ['teamId'] },
    { columns: ['contactId'] },
    { columns: ['companyId'] },
    { columns: ['dateDeadline'] },
    { columns: ['nextActivityAt'] },
    { columns: ['priority'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // lead → opportunity → (won | lost) → (re-opened back to opportunity).

  static async actionConvertToOpportunity(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const lead: any = await (this as any).findById(id)
      if (!lead || lead.type !== 'lead') continue
      await (this as any).update(id, {
        type: 'opportunity',
        dateConverted: now,
        dateOpen: lead.dateOpen ?? now,
      })
      eventBus.emit('crm:lead_converted', { id, ...lead, type: 'opportunity' })
    }
    return { effect: 'reload' as const, message: `${ids.length} lead(s) converted to opportunity`, type: 'success' as const }
  }

  static async actionMarkWon(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const lead: any = await (this as any).findById(id)
      if (!lead) continue
      await (this as any).update(id, {
        dateClosed: now,
        probability: 100,
        type: 'opportunity',
      })
      eventBus.emit('crm:lead_won', { id, ...lead })
    }
    return { effect: 'reload' as const, message: `${ids.length} deal(s) marked won — congrats`, type: 'success' as const }
  }

  static async actionMarkLost(ids: string[], lostReasonId?: string, lostNote?: string) {
    const now = new Date()
    for (const id of ids) {
      const lead: any = await (this as any).findById(id)
      if (!lead) continue
      await (this as any).update(id, {
        dateClosed: now,
        probability: 0,
        lostReasonId: lostReasonId ?? lead.lostReasonId,
        lostNote: lostNote ?? lead.lostNote,
      })
      eventBus.emit('crm:lead_lost', { id, ...lead, lostReasonId })
    }
    return { effect: 'reload' as const, message: `${ids.length} deal(s) marked lost`, type: 'warning' as const }
  }

  static async actionReopen(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { dateClosed: null, lostReasonId: null, lostNote: null })
      eventBus.emit('crm:lead_reopened', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} deal(s) re-opened`, type: 'info' as const }
  }

  static async actionAssignToMe(ids: string[], userId: string) {
    const now = new Date()
    for (const id of ids) {
      const lead: any = await (this as any).findById(id)
      if (!lead) continue
      await (this as any).update(id, {
        ownerId: userId,
        dateOpen: lead.dateOpen ?? now,
      })
      eventBus.emit('crm:lead_assigned', { id, ownerId: userId })
    }
    return { effect: 'reload' as const, message: `${ids.length} deal(s) assigned`, type: 'success' as const }
  }
}
