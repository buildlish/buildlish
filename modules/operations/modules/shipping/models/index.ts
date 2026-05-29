import { ModelRegistry, ViewValidator } from '@buildlish/core'

// Vehicle + Driver live in operations.fleet now (they're shared across
// shipping, manufacturing, and service). Shipping declares fleet as a
// dependency in its manifest so the tables exist by the time shipping
// boots; we don't register them here to avoid double-registration.

export { Carrier } from './Carrier.model'
export { DeliveryMethod } from './DeliveryMethod.model'
export { DeliveryZone } from './DeliveryZone.model'
export { RateCard } from './RateCard.model'
export { Route } from './Route.model'
export { RouteStop } from './RouteStop.model'
export { ShippingManifest } from './ShippingManifest.model'
export { Shipment } from './Shipment.model'
export { Waybill } from './Waybill.model'
export { TrackingEvent } from './TrackingEvent.model'

import { Carrier } from './Carrier.model'
import { DeliveryMethod } from './DeliveryMethod.model'
import { DeliveryZone } from './DeliveryZone.model'
import { RateCard } from './RateCard.model'
import { Route } from './Route.model'
import { RouteStop } from './RouteStop.model'
import { ShippingManifest } from './ShippingManifest.model'
import { Shipment } from './Shipment.model'
import { Waybill } from './Waybill.model'
import { TrackingEvent } from './TrackingEvent.model'

export const registerShippingModels = async (): Promise<void> => {
  // Order matters for FK creation: independent masters → dependents.
  // Vehicle/Driver omitted intentionally — owned by operations.fleet.
  const models = [
    Carrier,
    DeliveryMethod,
    DeliveryZone,
    RateCard,
    Route,
    ShippingManifest,
    Shipment,
    RouteStop,
    Waybill,
    TrackingEvent,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
