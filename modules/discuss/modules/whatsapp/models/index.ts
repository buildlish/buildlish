import { ModelRegistry } from '@buildlish/core'
import { WhatsAppPhoneNumber } from './WhatsAppPhoneNumber.model'
import { WhatsAppTemplate } from './WhatsAppTemplate.model'
import { WhatsAppTemplateComponent } from './WhatsAppTemplateComponent.model'
import { WhatsAppContact } from './WhatsAppContact.model'
import { WhatsAppConversationWindow } from './WhatsAppConversationWindow.model'
import { WhatsAppMediaAsset } from './WhatsAppMediaAsset.model'

export {
  WhatsAppPhoneNumber,
  WhatsAppTemplate,
  WhatsAppTemplateComponent,
  WhatsAppContact,
  WhatsAppConversationWindow,
  WhatsAppMediaAsset,
}

export async function registerWhatsAppModels(): Promise<void> {
  // Order matters: tables that other tables FK to come first.
  ModelRegistry.register('wa_phone_numbers', WhatsAppPhoneNumber)
  ModelRegistry.register('wa_templates', WhatsAppTemplate)
  ModelRegistry.register('wa_template_components', WhatsAppTemplateComponent)
  ModelRegistry.register('wa_contacts', WhatsAppContact)
  ModelRegistry.register('wa_conversation_windows', WhatsAppConversationWindow)
  ModelRegistry.register('wa_media_assets', WhatsAppMediaAsset)
}
