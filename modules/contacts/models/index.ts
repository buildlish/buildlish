import { ModelRegistry } from '@buildlish/core'

export { Contact } from './Contact.model'
export { ContactCategory } from './ContactCategory.model'
export { ContactTag } from './ContactTag.model'

import { Contact } from './Contact.model'
import { ContactCategory } from './ContactCategory.model'
import { ContactTag } from './ContactTag.model'

export const registerContactsModels = async (): Promise<void> => {
  ModelRegistry.register(ContactCategory.getTableName(), ContactCategory)
  ModelRegistry.register(ContactTag.getTableName(), ContactTag)
  ModelRegistry.register(Contact.getTableName(), Contact)
}
