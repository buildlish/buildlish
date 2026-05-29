import { BaseModel, Model } from '@buildlish/core'

/**
 * CrmPipeline — top-level container for a workflow of stages.
 * One CRM serves many use cases by giving each its own pipeline:
 *   • "Sales"          — qualify → propose → negotiate → won
 *   • "Customer Success" — onboarding → adoption → renewal
 *   • "Recruiting"     — sourced → screened → interview → offer → hired
 *   • "Real Estate"    — listing → showing → offer → contract → closed
 *   • "Fundraising"    — research → intro → pitch → due diligence → closed
 *
 * Industry-agnostic by design — a CRM that's only good for software
 * sales is not actually a CRM.
 */
@Model({
  tableName: 'crm_pipelines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CrmPipeline extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:        { type: 'string', required: true, length: 120 },
    code:        { type: 'string', unique: true, length: 60 },
    description: { type: 'text' },

    kind: {
      type: 'enum',
      enumName: 'crm_pipeline_kind_enum',
      enum: ['sales', 'customer_success', 'support', 'recruiting', 'real_estate', 'fundraising', 'partner', 'custom'],
      default: 'sales',
    },

    // Defines whether unqualified leads land here first, or only opportunities.
    useLeads:         { type: 'boolean', default: true,
                        help: 'Pipeline accepts raw leads (un-qualified) as well as opportunities' },
    useOpportunities: { type: 'boolean', default: true },

    color:    { type: 'color' },
    icon:     { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 10 },

    isDefault: { type: 'boolean', default: false,
                 help: 'New leads with no pipeline land here' },
    isActive:  { type: 'boolean', default: true, index: true },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['isActive'] },
    { columns: ['kind'] },
  ]
}
