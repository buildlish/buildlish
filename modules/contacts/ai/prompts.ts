import type { StarterPrompt } from '@buildlish/module-ai'

/**
 * Contacts starter prompts — surface in the AssistantPanel empty
 * state once the contacts module is installed. Each one is a single
 * sentence Yahya can act on by calling skill.contacts.find_contacts
 * (auto-registered by SkillMcpBridge).
 */
const prompts: StarterPrompt[] = [
  {
    id: 'contacts.find_recent',
    label: 'Show me the contacts added this week',
    section: 'CRM',
    icon: 'search',
  },
  {
    id: 'contacts.find_companies',
    label: 'List company contacts',
    section: 'CRM',
    icon: 'search',
  },
  {
    id: 'contacts.find_by_name',
    label: 'Find contacts named Acme',
    section: 'CRM',
    icon: 'search',
  },
]

export default prompts
