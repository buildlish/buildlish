import { BaseModel, Model } from '@buildlish/core'

/**
 * Links an Attribute to a ProductTemplate, along with the subset of
 * attribute values this template uses. Variant generation cross-products
 * the values across all `createsVariant=true` attributes.
 *
 *   Template: "Cotton T-Shirt"
 *     line(color, [Red, Blue, Black])
 *     line(size, [S, M, L])
 *   → 9 variants generated
 *
 * `valueIds` is jsonb of attribute_value uuids so we don't need a 4th junction table.
 */
@Model({
  tableName: 'ops_template_attribute_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TemplateAttributeLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    templateId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' },
    },
    attributeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_attributes', field: 'id', onDelete: 'RESTRICT' },
    },

    // Selected attribute_value ids (array). For free-form attributes
    // (`hasFixedValues=false`), this can be empty and per-variant freeText
    // is used instead.
    valueIds: { type: 'jsonb' },

    // Override: even if attribute.createsVariant=true, force this line
    // to NOT create variants (treat as informational only).
    createsVariantOverride: { type: 'boolean' },

    sequence: { type: 'integer', default: 10 },
    isRequired: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['templateId'] },
    { columns: ['templateId', 'attributeId'], unique: true },
  ]
}
