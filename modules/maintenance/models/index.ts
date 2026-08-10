import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { MaintEquipmentCategory } from './MaintEquipmentCategory.model'
export { MaintEquipment } from './MaintEquipment.model'
export { MaintTeam } from './MaintTeam.model'
export { MaintPlan } from './MaintPlan.model'
export { MaintRequest } from './MaintRequest.model'
export { MaintMeterReading } from './MaintMeterReading.model'
export { MaintPartsConsumption } from './MaintPartsConsumption.model'

import { MaintEquipmentCategory } from './MaintEquipmentCategory.model'
import { MaintEquipment } from './MaintEquipment.model'
import { MaintTeam } from './MaintTeam.model'
import { MaintPlan } from './MaintPlan.model'
import { MaintRequest } from './MaintRequest.model'
import { MaintMeterReading } from './MaintMeterReading.model'
import { MaintPartsConsumption } from './MaintPartsConsumption.model'

export const registerMaintenanceModels = async (): Promise<void> => {
  const models = [MaintEquipmentCategory, MaintEquipment, MaintTeam, MaintPlan,
                  MaintRequest, MaintMeterReading, MaintPartsConsumption]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
