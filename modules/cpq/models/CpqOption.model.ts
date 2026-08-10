import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqOption — one question/dimension in a configurator (Color,
 * Memory, Service Plan, Warranty Years). When the option resolves to a
 * specific catalog choice, it points to an `ops_product_variants` row;
 * for non-cataloged choices (engraving text, dedicated IP, custom URL)
 * it just collects a value.
 */
@Model({ tableName: 'cpq_options', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class CpqOption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    configuratorId: { type: 'uuid', required: true, reference: { table: 'cpq_configurators', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },
    label: { type: 'string', required: true, length: 200 },
    helperText: { type: 'text' },
    sequence: { type: 'integer', required: true, default: 1 },
    stepNumber: { type: 'integer' },
    groupName: { type: 'string', length: 100 },
    optionKind: {
      type: 'enum', enumName: 'cpq_option_kind_enum',
      enum: ['single_choice', 'multiple_choice', 'dropdown', 'radio', 'image_swatch', 'colour_swatch', 'slider', 'quantity', 'text_input', 'textarea', 'number_input', 'date_input', 'file_upload', 'toggle', 'product_picker', 'variant_picker', 'attribute_link', 'calculated', 'section_header', 'image_display'],
      required: true, default: 'single_choice',
    },
    productAttributeId: { type: 'uuid', reference: { table: 'ops_attributes', field: 'id', onDelete: 'SET NULL' } },
    optionsJson: { type: 'jsonb' },
    defaultVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    defaultValue: { type: 'string', length: 500 },
    isRequired: { type: 'boolean', default: true },
    isHidden: { type: 'boolean', default: false },
    isReadOnly: { type: 'boolean', default: false },
    minValue: { type: 'decimal', precision: 18, scale: 4 },
    maxValue: { type: 'decimal', precision: 18, scale: 4 },
    minLength: { type: 'integer' },
    maxLength: { type: 'integer' },
    priceImpactKind: {
      type: 'enum', enumName: 'cpq_option_price_impact_kind_enum',
      enum: ['none', 'flat_add', 'flat_subtract', 'percent_uplift', 'percent_discount', 'replace_base', 'per_unit', 'per_quantity_squared', 'from_pricing_tier'],
      default: 'none',
    },
    priceImpactAmount: { type: 'decimal', precision: 18, scale: 4 },
    priceImpactPct: { type: 'decimal', precision: 7, scale: 4 },
    pricingTierId: { type: 'uuid', reference: { table: 'cpq_pricing_tiers', field: 'id', onDelete: 'SET NULL' } },
    addsCatalogVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    imageUrl: { type: 'string', length: 1000 },
    iconName: { type: 'string', length: 80 },
    tooltip: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['configuratorId', 'sequence'] },
    { columns: ['configuratorId', 'code'], unique: true },
  ]
}
