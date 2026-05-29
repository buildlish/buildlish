import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'onboarding_messages',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class OnboardingMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    sessionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'onboarding_sessions', field: 'id', onDelete: 'CASCADE' },
    },

    role: {
      type: 'enum',
      enumName: 'onboard_msg_role_enum',
      enum: ['user', 'assistant', 'system', 'tool'],
      required: true,
    },

    // Human-readable message body
    content: { type: 'text' },

    // Structured ui hints emitted alongside the message — buttons,
    // quick-reply chips, recipe cards, plan diff, tour invitations.
    // The frontend reads `ui` to render rich, interactive turns rather
    // than walls of text.
    //   { kind: 'quick_replies', options: [{label, value}, ...] }
    //   { kind: 'recipe_cards', recipeIds: [...] }
    //   { kind: 'plan_diff', planId: '...' }
    //   { kind: 'tour_invite', tourCode: '...', stepIndex: 0 }
    //   { kind: 'highlight', selector: '.lead-create-button', body: '...' }
    ui: { type: 'jsonb' },

    // Tool invocations on this turn — supports inspecting the
    // consultant's decisions ("why did it pick that recipe?")
    toolCalls: { type: 'jsonb' },
    toolResults: { type: 'jsonb' },

    // Field updates this turn applied to BusinessProfile
    profilePatches: { type: 'jsonb' },

    // Tokens + cost
    promptTokens: { type: 'integer', default: 0 },
    completionTokens: { type: 'integer', default: 0 },
  }

  static indexes = [
    { columns: ['sessionId', 'created_at'], name: 'idx_onboard_msg_session_time' },
  ]
}
