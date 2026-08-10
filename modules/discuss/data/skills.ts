/**
 * Default skills seeded for the Discuss module.
 *
 * Each entry becomes a row in `ai_skills` on first boot. They
 * attach to the discuss graph nodes (`model:discuss_conversations`,
 * `model:discuss_messages`, relation nodes to CRM) so the AI
 * picks them up via graph-walked discovery automatically.
 *
 * Insertion is idempotent: the seeder checks `code` and skips if
 * already present.
 */
export const DISCUSS_SKILLS = [
  {
    code: 'discuss.classify_intent',
    name: 'Classify intent',
    description:
      'Categorise an inbound message into one of: question, complaint, request, lead_inquiry, billing, support, chitchat, urgent. Sets conversation.intent.',
    systemPrompt:
      'You read the latest inbound message in a conversation thread and decide which single intent label applies. Output a short label and a confidence 0..1.',
    tools: ['read.read', 'context.model'],
    attachedNodes: ['model:discuss_messages', 'model:discuss_conversations'],
    requires: { modules: ['discuss'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'discuss.draft_reply',
    name: 'Draft reply',
    description:
      'Compose a polite, on-brand reply to the latest inbound message. Honours the channel\'s tone, the user\'s past style, and any linked CRM context.',
    systemPrompt:
      'You are drafting an outbound reply for an external customer conversation. Read the conversation history, the channel\'s brand, and any linked CRM lead/account. Draft a reply that is concise, courteous, factually grounded in the context provided. Do not invent facts. Match the language of the latest inbound message. End with a clear next step or question.',
    tools: ['read.read', 'read.related', 'context.model', 'memory.search'],
    attachedNodes: ['model:discuss_conversations', 'model:discuss_messages'],
    requires: { modules: ['discuss'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'discuss.summarize_thread',
    name: 'Summarize thread',
    description:
      'Produce a 3-bullet summary of a long conversation thread: what the customer wants, what we said, the next step.',
    systemPrompt:
      'Summarise the conversation thread for a busy teammate in three bullets: 1) what the customer wants, 2) what we have already said, 3) the next step.',
    tools: ['read.list', 'read.read'],
    attachedNodes: ['model:discuss_conversations'],
    requires: { modules: ['discuss'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'discuss.pick_next_stage',
    name: 'Pick next stage',
    description:
      'Suggest the appropriate next workflow stage for a conversation based on the latest activity. Honours the workflow transitions allowed by the model definition.',
    systemPrompt:
      'You look at a conversation\'s recent messages and current stage, and propose the most likely next stage. Output one of: open, pending, snoozed, resolved with a short rationale.',
    tools: ['read.read', 'workflow.list_available'],
    attachedNodes: ['field:discuss_conversations.stage'],
    requires: { modules: ['discuss'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'discuss.translate',
    name: 'Translate message',
    description:
      'Translate a message between any two supported languages, preserving tone and any technical vocabulary.',
    systemPrompt:
      'Translate the provided message text into the target language. Preserve tone, do not add commentary, and leave proper nouns + product names unchanged.',
    tools: [],
    attachedNodes: ['model:discuss_messages'],
    requires: { modules: ['discuss'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'discuss.convert_to_lead',
    name: 'Convert chat to lead',
    description:
      'When the conversation looks like a sales inquiry, create a CRM lead from the conversation context and link it back.',
    systemPrompt:
      'Decide whether the conversation should produce a CRM lead. If yes, extract: contact name, company, channel, summarised need. Create the lead via write.create on crm_leads and link it via PATCH on the conversation\'s crmLeadId field.',
    tools: ['read.read', 'write.create', 'write.update', 'context.model'],
    attachedNodes: ['relation:crm_leads<->discuss_conversations'],
    requires: { modules: ['discuss', 'crm'] },
    authorType: 'system',
    isActive: true,
  },
]
