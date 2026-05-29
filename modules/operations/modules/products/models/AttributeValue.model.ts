import { BaseModel, Model } from '@buildlish/core'

/**
 * A possible value for an attribute when hasFixedValues=true.
 *
 *   Color: Red (#ef4444), Blue (#3b82f6), ...
 *   Size:  S, M, L, XL, XXL
 *   Fuel:  Petrol, Diesel, Hybrid, EV
 *
 * The shape covers every value type via a union of optional columns —
 * which one is meaningful depends on the parent attribute's valueType.
 * This keeps the schema flat and indexable rather than a giant jsonb.
 */
@Model({
  tableName: 'ops_attribute_values',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class AttributeValue extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    attributeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_attributes', field: 'id', onDelete: 'CASCADE' },
    },

    // Display + canonical
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', length: 100 },
    description: { type: 'text' },

    // ── Typed value columns — populated based on parent.valueType ──

    // Primitives
    textValue: { type: 'string', length: 500 },
    richTextValue: { type: 'text' },                  // HTML / markdown
    numberValue: { type: 'decimal', precision: 18, scale: 6 },
    integerValue: { type: 'bigint' },
    percentageValue: { type: 'decimal', precision: 8, scale: 4 },
    currencyAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    booleanValue: { type: 'boolean' },

    // Date / time
    dateValue: { type: 'date' },
    datetimeValue: { type: 'datetime' },
    timeValue: { type: 'string', length: 20 },        // 'HH:MM:SS' (no DB time type for portability)
    durationSeconds: { type: 'integer' },             // store any duration as seconds

    // Visual
    colorHex: { type: 'string', length: 9 },          // #RRGGBB or #RRGGBBAA
    swatchImageUrl: { type: 'string', length: 500 },  // material/fabric swatch
    imageUrl: { type: 'string', length: 500 },        // full preview image

    // Files
    fileUrl: { type: 'string', length: 500 },
    fileName: { type: 'string', length: 250 },
    fileSize: { type: 'bigint' },
    fileMimeType: { type: 'string', length: 100 },

    // Contact / web
    urlValue: { type: 'string', length: 1000 },
    emailValue: { type: 'string', length: 200 },
    phoneValue: { type: 'string', length: 30 },

    // Geo
    coordLat: { type: 'decimal', precision: 10, scale: 7 },
    coordLng: { type: 'decimal', precision: 10, scale: 7 },

    // Free-form structured
    jsonValue: { type: 'jsonb' },

    // Range
    rangeFrom: { type: 'decimal', precision: 18, scale: 6 },
    rangeTo: { type: 'decimal', precision: 18, scale: 6 },

    // Relation (single FK target — model carried on parent attribute)
    relationId: { type: 'uuid' },

    // For ordered selects (S < M < L < XL): controls UI ordering and >=/<= filters
    sequence: { type: 'integer', default: 10 },

    // Price impact when this value is selected (e.g. "+$50 for Leather")
    priceExtra: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Per-tenant override of inactive values without deleting
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['attributeId', 'sequence'] },
    { columns: ['attributeId', 'code'] },
    { columns: ['relationId'] },
  ]
}
