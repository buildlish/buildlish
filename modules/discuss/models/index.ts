import { ModelRegistry } from '@buildlish/core'
import { Channel } from './Channel.model'
import { Conversation } from './Conversation.model'
import { Message } from './Message.model'
import { Team } from './Team.model'
import { TeamMembership } from './TeamMembership.model'
import { Macro } from './Macro.model'
import { Sla } from './Sla.model'
import { InboxView } from './InboxView.model'
import { ContactIdentity } from './ContactIdentity.model'

export {
  Channel,
  Conversation,
  Message,
  Team,
  TeamMembership,
  Macro,
  Sla,
  InboxView,
  ContactIdentity,
}

export async function registerDiscussModels(): Promise<void> {
  ModelRegistry.register('discuss_teams', Team)
  ModelRegistry.register('discuss_team_memberships', TeamMembership)
  ModelRegistry.register('discuss_channels', Channel)
  ModelRegistry.register('discuss_conversations', Conversation)
  ModelRegistry.register('discuss_messages', Message)
  ModelRegistry.register('discuss_macros', Macro)
  ModelRegistry.register('discuss_slas', Sla)
  ModelRegistry.register('discuss_inbox_views', InboxView)
  ModelRegistry.register('discuss_contact_identities', ContactIdentity)
}
