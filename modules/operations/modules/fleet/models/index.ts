import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Vehicle } from './Vehicle.model'
export { Driver } from './Driver.model'
export { VehicleAssignment } from './VehicleAssignment.model'
export { MaintenanceSchedule } from './MaintenanceSchedule.model'
export { MaintenanceWorkOrder } from './MaintenanceWorkOrder.model'
export { FuelLog } from './FuelLog.model'
export { OdometerReading } from './OdometerReading.model'
export { IncidentReport } from './IncidentReport.model'
export { FleetInsurancePolicy } from './FleetInsurancePolicy.model'

import { Vehicle } from './Vehicle.model'
import { Driver } from './Driver.model'
import { VehicleAssignment } from './VehicleAssignment.model'
import { MaintenanceSchedule } from './MaintenanceSchedule.model'
import { MaintenanceWorkOrder } from './MaintenanceWorkOrder.model'
import { FuelLog } from './FuelLog.model'
import { OdometerReading } from './OdometerReading.model'
import { IncidentReport } from './IncidentReport.model'
import { FleetInsurancePolicy } from './FleetInsurancePolicy.model'

export const registerFleetModels = async (): Promise<void> => {
  // FK order: masters first, then operational rows.
  const models = [
    Vehicle,
    Driver,
    FleetInsurancePolicy,
    MaintenanceSchedule,
    VehicleAssignment,
    MaintenanceWorkOrder,
    OdometerReading,
    FuelLog,
    IncidentReport,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
