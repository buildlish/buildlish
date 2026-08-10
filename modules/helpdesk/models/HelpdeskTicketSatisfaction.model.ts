import { BaseModel, Model } from '@buildlish/core'

/**
 * HelpdeskTicketSatisfaction — CSAT survey responses captured after
 * ticket resolution. Drives the customerSatisfactionPct rollup on
 * queues + agents.
 */
@Model({
  tableName: 'helpdesk_ticket_satisfaction',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class HelpdeskTicketSatisfaction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    ticketId: { type: 'uuid', required: true, reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'CASCADE' } },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerEmail: { type: 'string', length: 300 },

    surveyKind: {
      type: 'enum',
      enumName: 'helpdesk_sat_survey_kind_enum',
      enum: ['csat_5pt', 'csat_3pt_emoji', 'nps', 'thumbs_up_down', 'custom'],
      default: 'csat_5pt',
    },

    rating: { type: 'integer' },                                                 // 1..5 or NPS 0..10
    comment: { type: 'text' },
    npsCategory: {
      type: 'enum',
      enumName: 'helpdesk_sat_nps_category_enum',
      enum: ['detractor', 'passive', 'promoter', 'na'],
      default: 'na',
    },

    sentAt: { type: 'datetime' },
    respondedAt: { type: 'datetime' },
    declinedAt: { type: 'datetime' },

    agentAtResolutionUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    queueAtResolutionId: { type: 'uuid', reference: { table: 'helpdesk_queues', field: 'id', onDelete: 'SET NULL' } },

    publicToken: { type: 'string', length: 100, unique: true },
  }

  static indexes = [
    { columns: ['ticketId'] },
    { columns: ['customerContactId'] },
    { columns: ['rating'] },
    { columns: ['npsCategory'] },
    { columns: ['publicToken'], unique: true },
    { columns: ['respondedAt'] },
  ]
}
