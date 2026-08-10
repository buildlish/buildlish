import { BaseModel, Model } from '@buildlish/core'

/**
 * Macro — a saved canned reply / template.
 *
 * Live alongside skills: a macro is the simplest possible
 * "skill" — just a body to insert. Where a skill executes a
 * prompt, a macro just substitutes variables. Users author them
 * in the inbox sidebar; the AI can suggest them too.
 *
 * `attachedNodes` mirrors the AiSkill field — drives graph
 * placement so "the SLA breach apology" macro shows up when
 * focused on a conversation in `pending` stage with a missed SLA.
 */
@Model({
  tableName: 'discuss_macros',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class Macro extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    /** Templated body. `{{var}}` placeholders substituted at apply
     *  time from the surrounding conversation context (lead name,
     *  product, etc.). */
    body: { type: 'text', required: true },

    /** Default channel kinds where this macro shows up. Empty =
     *  all channels. */
    channelKinds: { type: 'array', arrayType: 'string' },

    /** Graph attachment — same shape as AiSkill.attachedNodes. */
    attachedNodes: { type: 'jsonb' },

    /** Language tag for multilingual workspaces (en-US, ar-SA). */
    language: { type: 'string', length: 10 },

    usageCount: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
    { columns: ['language'] },
  ]
}
