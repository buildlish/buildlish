import { ModelRegistry } from '@buildlish/core'

export { Persona } from './Persona.model'
export { PersonaDomain } from './PersonaDomain.model'

import { Persona } from './Persona.model'
import { PersonaDomain } from './PersonaDomain.model'

export const registerPersonasModels = async (): Promise<void> => {
  ModelRegistry.register(Persona.getTableName(), Persona)
  ModelRegistry.register(PersonaDomain.getTableName(), PersonaDomain)
}
