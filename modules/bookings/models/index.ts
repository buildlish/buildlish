import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { BookingsResourceGroup } from './BookingsResourceGroup.model'
export { BookingsResource } from './BookingsResource.model'
export { BookingsService } from './BookingsService.model'
export { BookingsAvailabilityRule } from './BookingsAvailabilityRule.model'
export { BookingsBooking } from './BookingsBooking.model'
export { BookingsBookingParticipant } from './BookingsBookingParticipant.model'
export { BookingsWaitlistEntry } from './BookingsWaitlistEntry.model'

import { BookingsResourceGroup } from './BookingsResourceGroup.model'
import { BookingsResource } from './BookingsResource.model'
import { BookingsService } from './BookingsService.model'
import { BookingsAvailabilityRule } from './BookingsAvailabilityRule.model'
import { BookingsBooking } from './BookingsBooking.model'
import { BookingsBookingParticipant } from './BookingsBookingParticipant.model'
import { BookingsWaitlistEntry } from './BookingsWaitlistEntry.model'

export const registerBookingsModels = async (): Promise<void> => {
  const models = [BookingsResourceGroup, BookingsResource, BookingsService,
                  BookingsAvailabilityRule, BookingsBooking, BookingsBookingParticipant, BookingsWaitlistEntry]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
