import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { EventsEvent } from './EventsEvent.model'
export { EventsTicketType } from './EventsTicketType.model'
export { EventsRegistration } from './EventsRegistration.model'
export { EventsSession } from './EventsSession.model'
export { EventsSpeaker } from './EventsSpeaker.model'
export { EventsSponsor } from './EventsSponsor.model'
export { EventsCheckIn } from './EventsCheckIn.model'

import { EventsEvent } from './EventsEvent.model'
import { EventsTicketType } from './EventsTicketType.model'
import { EventsRegistration } from './EventsRegistration.model'
import { EventsSession } from './EventsSession.model'
import { EventsSpeaker } from './EventsSpeaker.model'
import { EventsSponsor } from './EventsSponsor.model'
import { EventsCheckIn } from './EventsCheckIn.model'

export const registerEventsModels = async (): Promise<void> => {
  const models = [EventsEvent, EventsTicketType, EventsRegistration, EventsSession,
                  EventsSpeaker, EventsSponsor, EventsCheckIn]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
