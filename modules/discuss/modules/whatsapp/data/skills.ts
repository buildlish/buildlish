/**
 * Default skills seeded for the WhatsApp submodule.
 *
 * They attach to:
 *   • model:wa_templates           — template-side reasoning
 *   • model:discuss_conversations  — Channel.kind='whatsapp' filter
 *   • field:discuss_messages.body  — composer pivot
 *
 * SkillIndexer mirrors these into knowledge_nodes on boot so the
 * graph slice naturally pulls them when Yahya is anchored on a
 * WhatsApp thread.
 */
export const WHATSAPP_SKILLS = [
  {
    code: 'whatsapp.template_pick',
    name: 'Pick approved template',
    description:
      'When the 24h Customer Service Window has expired, propose the best APPROVED WhatsApp template for the conversation. Ranks by category-fit (utility vs marketing), recent send-success, and language match. Returns up to 3 ranked candidates with the variables they need.',
    systemPrompt:
      'You are picking a WhatsApp template to send to a contact outside the 24h Customer Service Window. Read the conversation intent + the contact locale + recent activity. From the channel\'s APPROVED templates, propose up to 3 ranked candidates with a short reason. Prefer utility-category templates for transactional follow-ups; marketing-category only when consentStatus is opt_in. If no approved template matches, say so plainly and recommend creating one.',
    tools: ['read.list', 'read.read', 'context.field'],
    attachedNodes: ['model:wa_templates', 'model:discuss_conversations'],
    requires: { modules: ['discuss.whatsapp'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'whatsapp.compose_with_window',
    name: 'Compose respecting window',
    description:
      'Draft an outbound WhatsApp message. Reads the conversation\'s window state first: inside 24h → freeform reply; outside → switch to template mode via whatsapp.template_pick. Never produces text that would be rejected by Meta.',
    systemPrompt:
      'You are drafting a WhatsApp reply. First call read.read on wa_conversation_windows for this conversation to learn if the 24h window is open. INSIDE the window → free-form text matching the prior thread\'s tone. OUTSIDE the window → call whatsapp.template_pick, choose the top candidate, and produce the substitution variables that template needs.',
    tools: ['read.read', 'read.list', 'skill.view', 'context.field'],
    attachedNodes: ['model:discuss_conversations', 'model:discuss_messages'],
    requires: { modules: ['discuss.whatsapp'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'whatsapp.author_template',
    name: 'Author a template',
    description:
      'Draft a new template for Meta review. Produces well-formed header/body/footer/buttons that pass Meta\'s common rejection reasons (no emojis in header, ≤60 char footer, accurate examples, valid {{n}} order).',
    systemPrompt:
      'You are authoring a WhatsApp template for Meta review. Output: category (marketing|utility|authentication), language, body text with {{n}} placeholders, optional header (text or media), optional footer (≤60 chars), optional quick-reply buttons. AVOID known rejection triggers: emojis in header text, profanity, vague placeholders, sample values that look like real PII, broken {{n}} sequence.',
    tools: ['write.create', 'context.model'],
    attachedNodes: ['model:wa_templates'],
    requires: { modules: ['discuss.whatsapp'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'whatsapp.consent_check',
    name: 'Check marketing consent',
    description:
      'Before any marketing-category outbound, verify the contact\'s consentStatus is opt_in. Block sends when opt_out or unknown.',
    systemPrompt:
      'You are checking whether a marketing-category outbound is permitted. Read the WhatsAppContact row for this conversation. consentStatus must be opt_in for marketing templates. opt_out → block and propose an apology / unsubscribe confirmation instead. unknown → block and recommend an explicit opt-in capture flow first.',
    tools: ['read.read'],
    attachedNodes: ['model:wa_contacts', 'model:wa_templates'],
    requires: { modules: ['discuss.whatsapp'] },
    authorType: 'system',
    isActive: true,
  },
]
