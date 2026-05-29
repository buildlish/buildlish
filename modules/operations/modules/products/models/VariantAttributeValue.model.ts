import { BaseModel, Model } from '@buildlish/core'

/**
 * Junction: which attribute values define this variant.
 *
 *   Variant "TSHIRT-RED-L":
 *     row(attribute=color, value=Red)
 *     row(attribute=size,  value=L)
 *
 *   Variant "BIKE-MOUNTAIN" with multi_select attribute "features":
 *     row(attribute=features, value=Suspension)
 *     row(attribute=features, value=Disc Brakes)
 *     row(attribute=features, value=Tubeless)
 *
 * Free-form attributes (`hasFixedValues=false`) carry their value in one
 * of the `free*` columns instead of pointing to a fixed value row.
 *
 * Single vs multi:
 *   - Single-value attributes are enforced to one row per (variant,
 *     attribute) via an application-level check before insert (the
 *     uniqueness can't be a DB constraint anymore because multi_select
 *     attributes legitimately need many rows).
 *   - Multi-value attributes (`multi_select`, `multi_relation`) write
 *     one row per selected value, OR use the inline `freeMulti` jsonb
 *     for ephemeral / per-variant ordered lists.
 */
@Model({
  tableName: 'ops_variant_attribute_values',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class VariantAttributeValue extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' },
    },
    attributeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_attributes', field: 'id', onDelete: 'RESTRICT' },
    },

    // For multi-value attributes — order within the selection set
    sequence: { type: 'integer', default: 10 },

    // Either reference a fixed AttributeValue, or carry a free value inline.
    valueId: {
      type: 'uuid',
      reference: { table: 'ops_attribute_values', field: 'id', onDelete: 'RESTRICT' },
    },

    // Inline free values — used when attribute.hasFixedValues = false
    freeText: { type: 'string', length: 500 },
    freeRichText: { type: 'text' },
    freeNumber: { type: 'decimal', precision: 18, scale: 6 },
    freeInteger: { type: 'bigint' },
    freePercentage: { type: 'decimal', precision: 8, scale: 4 },
    freeCurrencyAmount: { type: 'decimal', precision: 18, scale: 4 },
    freeCurrencyCode: { type: 'string', length: 3 },
    freeBoolean: { type: 'boolean' },
    freeDate: { type: 'date' },
    freeDatetime: { type: 'datetime' },
    freeTime: { type: 'string', length: 20 },
    freeDurationSeconds: { type: 'integer' },
    freeColorHex: { type: 'string', length: 9 },
    freeImageUrl: { type: 'string', length: 500 },
    freeFileUrl: { type: 'string', length: 500 },
    freeUrl: { type: 'string', length: 1000 },
    freeEmail: { type: 'string', length: 200 },
    freePhone: { type: 'string', length: 30 },
    freeCoordLat: { type: 'decimal', precision: 10, scale: 7 },
    freeCoordLng: { type: 'decimal', precision: 10, scale: 7 },
    freeJson: { type: 'jsonb' },
    freeRangeFrom: { type: 'decimal', precision: 18, scale: 6 },
    freeRangeTo: { type: 'decimal', precision: 18, scale: 6 },
    freeRelationId: { type: 'uuid' },                    // FK; target model on the attribute

    // Inline multi-value payload — alternative to many rows for the same
    // (variant, attribute). Useful when the order matters and selection
    // is a single user action. Each item is either {valueId} or a free shape.
    freeMulti: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['variantId'] },
    { columns: ['variantId', 'attributeId'] },                       // no longer unique — multi-value needs many rows
    { columns: ['variantId', 'attributeId', 'valueId'], unique: true }, // but the SAME pick can't repeat
    { columns: ['valueId'] },
  ]
}
