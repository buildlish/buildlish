import { BaseModel, Model } from '@buildlish/core'

/**
 * EsignField — a single interactive field placed on the envelope's
 * document (signature box, date stamp, text input, checkbox, etc).
 * Bound to a specific signer (or any signer for shared fields).
 */
@Model({ tableName: 'esign_fields', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class EsignField extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    envelopeId: { type: 'uuid', required: true, reference: { table: 'esign_envelopes', field: 'id', onDelete: 'CASCADE' } },
    signerId: { type: 'uuid', reference: { table: 'esign_signers', field: 'id', onDelete: 'CASCADE' } },
    fieldKind: {
      type: 'enum', enumName: 'esign_field_kind_enum',
      enum: ['signature', 'initials', 'date_signed', 'name', 'email', 'company', 'title', 'text', 'multiline_text', 'number', 'checkbox', 'radio', 'dropdown', 'file_upload', 'stamp', 'attachment_request', 'note'],
      required: true, default: 'signature',
    },
    label: { type: 'string', length: 200 },
    placeholder: { type: 'string', length: 200 },
    pageNumber: { type: 'integer', required: true, default: 1 },
    positionXPct: { type: 'decimal', precision: 7, scale: 4 },
    positionYPct: { type: 'decimal', precision: 7, scale: 4 },
    widthPct: { type: 'decimal', precision: 7, scale: 4 },
    heightPct: { type: 'decimal', precision: 7, scale: 4 },
    anchorText: { type: 'string', length: 200 },
    anchorXOffset: { type: 'decimal', precision: 7, scale: 4 },
    anchorYOffset: { type: 'decimal', precision: 7, scale: 4 },
    isRequired: { type: 'boolean', default: true },
    isReadOnly: { type: 'boolean', default: false },
    validationRegex: { type: 'string', length: 500 },
    validationMessage: { type: 'string', length: 300 },
    optionsJson: { type: 'jsonb' },
    defaultValue: { type: 'string', length: 1000 },
    filledValue: { type: 'text' },
    filledAt: { type: 'datetime' },
    sequence: { type: 'integer', default: 1 },
    conditionalOnFieldId: { type: 'uuid', reference: { table: 'esign_fields', field: 'id', onDelete: 'SET NULL' } },
    conditionalOperator: {
      type: 'enum', enumName: 'esign_field_cond_op_enum',
      enum: ['equals', 'not_equals', 'contains', 'is_checked', 'is_not_checked'],
    },
    conditionalValue: { type: 'string', length: 500 },
    tooltip: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['envelopeId', 'signerId'] },
    { columns: ['envelopeId', 'pageNumber'] },
    { columns: ['signerId'] },
    { columns: ['fieldKind'] },
  ]
}
