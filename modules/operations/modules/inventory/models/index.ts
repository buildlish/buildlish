import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Warehouse } from './Warehouse.model'
export { StockLocation } from './StockLocation.model'
export { TrackingType } from './TrackingType.model'
export { StockLot } from './StockLot.model'
export { StockUnit } from './StockUnit.model'
export { StockLevel } from './StockLevel.model'
export { StockMove } from './StockMove.model'
export { StockEntry } from './StockEntry.model'
export { StockReservation } from './StockReservation.model'
export { CostingLayer } from './CostingLayer.model'
export { StockLedgerEntry } from './StockLedgerEntry.model'
export { CycleCount } from './CycleCount.model'
export { CycleCountLine } from './CycleCountLine.model'

import { Warehouse } from './Warehouse.model'
import { StockLocation } from './StockLocation.model'
import { TrackingType } from './TrackingType.model'
import { StockLot } from './StockLot.model'
import { StockUnit } from './StockUnit.model'
import { StockLevel } from './StockLevel.model'
import { StockMove } from './StockMove.model'
import { StockEntry } from './StockEntry.model'
import { StockReservation } from './StockReservation.model'
import { CostingLayer } from './CostingLayer.model'
import { StockLedgerEntry } from './StockLedgerEntry.model'
import { CycleCount } from './CycleCount.model'
import { CycleCountLine } from './CycleCountLine.model'

export const registerInventoryModels = async (): Promise<void> => {
  const models = [
    TrackingType,
    Warehouse,
    StockLocation,
    StockLot,
    StockUnit,
    StockLevel,
    StockEntry,
    StockMove,
    StockReservation,
    CostingLayer,
    StockLedgerEntry,
    CycleCount,
    CycleCountLine,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
