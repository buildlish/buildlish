import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqConfigurator — guided-selling shell attached 1:1 to an
 * `ops_product_templates` row that is "configurable" (cars, IT
 * appliances, signage, modular furniture, SaaS bundles). Owns the
 * ordered list of options/questions, the rule pipeline, and the
 * preview rendering hints. The catalog row stays canonical; this row
 * adds *how to sell it*.
 */
@Model({ tableName: 'cpq_configurators', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class CpqConfigurator extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    productTemplateId: { type: 'uuid', required: true, unique: true, reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' } },
    configuratorKind: {
      type: 'enum', enumName: 'cpq_configurator_kind_enum',
      enum: ['simple_options', 'guided_wizard', 'visual_3d', 'matrix_grid', 'rule_based_expert', 'ai_recommended'],
      required: true, default: 'simple_options',
    },
    layoutHint: {
      type: 'enum', enumName: 'cpq_configurator_layout_hint_enum',
      enum: ['single_page', 'wizard_steps', 'sidebar_palette', 'tabs', 'accordion'],
      default: 'wizard_steps',
    },
    requiresQuoteApproval: { type: 'boolean', default: false },
    allowsCustomLineItems: { type: 'boolean', default: false },
    enforceVariantMatch: { type: 'boolean', default: true },
    targetSalesChannel: {
      type: 'enum', enumName: 'cpq_configurator_channel_enum',
      enum: ['internal_sales', 'partner_portal', 'self_serve_storefront', 'pos', 'mobile_app', 'all_channels'],
      default: 'internal_sales',
    },
    helpVideoUrl: { type: 'string', length: 1000 },
    helpDocumentUrl: { type: 'string', length: 1000 },
    previewImageUrl: { type: 'string', length: 1000 },
    version: { type: 'integer', default: 1 },
    state: {
      type: 'enum', enumName: 'cpq_configurator_state_enum',
      enum: ['draft', 'in_review', 'active', 'deprecated', 'archived'],
      required: true, default: 'draft',
    },
    timesQuoted: { type: 'integer', default: 0 },
    timesOrdered: { type: 'integer', default: 0 },
    conversionRatePct: { type: 'decimal', precision: 5, scale: 2 },
    averageQuoteValue: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productTemplateId'], unique: true },
    { columns: ['state', 'targetSalesChannel'] },
  ]
}
