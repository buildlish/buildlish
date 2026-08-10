import { BaseModel, Model } from '@buildlish/core'

/**
 * WhatsAppConversationWindow — per-conversation 24-hour Customer
 * Service Window tracker + billing context.
 *
 * Meta's billing model: each conversation falls into a category
 * (marketing / utility / authentication / service) and consumes
 * one "conversation" slot for 24 hours starting from the first
 * business-initiated message in a category. Inside the
 * **Customer Service Window** (24h since the user's last inbound)
 * we can send freeform text; outside it we MUST use an approved
 * template.
 *
 * This row gets created on the first message of any conversation
 * + refreshed on every subsequent inbound. The dispatcher checks
 * `expiresAt` before send; outside the window, the agent's
 * `template_pick` skill auto-selects an approved template.
 */
@Model({
  tableName: 'wa_conversation_windows',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  ai: {
    description: '24-hour Customer Service Window state per conversation.',
    module: 'discuss.whatsapp',
  },
})
export class WhatsAppConversationWindow extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    conversationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_conversations', onDelete: 'CASCADE' },
    },

    /** ISO timestamp of the user's last inbound — anchors the 24h
     *  window. Refresh on every inbound. */
    lastInboundAt: { type: 'datetime' },

    /** ISO timestamp the window closes at — drives the UI's
     *  countdown and the dispatcher's pre-send check. */
    expiresAt: { type: 'datetime' },

    /** Whether the window is currently OPEN. Derived; we
     *  materialise it so list filters can use a simple boolean. */
    isOpen: { type: 'boolean', default: false },

    /** Meta-side conversation id — Meta returns this on the first
     *  outbound; we capture it for the billing reconciliation. */
    metaConversationId: { type: 'string', length: 100 },

    /** Billing category Meta charged us under for this window. */
    billingCategory: {
      type: 'enum',
      enumName: 'wa_billing_category',
      enum: ['marketing', 'utility', 'authentication', 'service', 'free'],
      default: 'free',
    },

    /** Conversation rate Meta charged (in account currency). */
    billingAmount: { type: 'decimal', precision: 12, scale: 6 },
    billingCurrency: { type: 'string', length: 8 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['conversationId'], unique: true },
    { columns: ['expiresAt'] },
    { columns: ['isOpen'] },
    { columns: ['metaConversationId'] },
  ]
}
