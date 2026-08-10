import { BaseModel, Model } from '@buildlish/core'

/**
 * WhatsAppTemplateComponent — one editable piece of a template.
 *
 * A template is built from up to 4 components:
 *
 *   • header  (text / image / video / document / location)
 *   • body    (text with {{1}}, {{2}} placeholders, required)
 *   • footer  (text, ≤60 chars)
 *   • buttons (quick reply / call / URL — up to 10)
 *
 * We store each row separately so the template editor can drag-
 * and-drop, run validation per component, and let the AI write a
 * single component without touching the others. On save the
 * parent template's `componentsJson` gets re-rendered.
 *
 * Variable substitutions are described in `variables[]` so the
 * send-time mapper knows which conversation field feeds which
 * placeholder.
 */
@Model({
  tableName: 'wa_template_components',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class WhatsAppTemplateComponent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    templateId: {
      type: 'uuid',
      required: true,
      reference: { table: 'wa_templates', onDelete: 'CASCADE' },
    },

    componentType: {
      type: 'enum',
      enumName: 'wa_component_type',
      enum: ['header', 'body', 'footer', 'buttons'],
      required: true,
    },

    /** For header components — what kind of media. */
    format: {
      type: 'enum',
      enumName: 'wa_component_format',
      enum: ['text', 'image', 'video', 'document', 'location'],
      default: 'text',
    },

    /** Raw text with `{{1}}, {{2}}` placeholders OR static text. */
    text: { type: 'text' },

    /** When format != text, the sample media URL Meta wants for
     *  approval review. */
    exampleMediaUrl: { type: 'url' },

    /** Buttons array. Each: { type: 'quick_reply'|'url'|'phone',
     *  text, url?, phone_number?, example? }. Empty when
     *  componentType != 'buttons'. */
    buttons: { type: 'jsonb' },

    /** Substitution map. Each: { index: 1, source: 'contact.name'|'literal', value, sample }.
     *  The send-time renderer pulls the actual value from the
     *  conversation row using the source path. */
    variables: { type: 'jsonb' },

    /** Ordering — Meta validates component order (header → body
     *  → footer → buttons). */
    sequence: { type: 'integer', default: 10 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['templateId'] },
    { columns: ['templateId', 'componentType', 'sequence'] },
  ]
}
