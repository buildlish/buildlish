import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { LeaveType } from './LeaveType.model'
export { LeaveAllocation } from './LeaveAllocation.model'
export { LeaveRequest } from './LeaveRequest.model'
export { PublicHoliday } from './PublicHoliday.model'

import { LeaveType } from './LeaveType.model'
import { LeaveAllocation } from './LeaveAllocation.model'
import { LeaveRequest } from './LeaveRequest.model'
import { PublicHoliday } from './PublicHoliday.model'

export const registerLeavesModels = async (): Promise<void> => {
  const models = [LeaveType, LeaveAllocation, LeaveRequest, PublicHoliday]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
