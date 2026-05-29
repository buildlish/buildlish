import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { TimeEntry } from './TimeEntry.model'
export { Timesheet } from './Timesheet.model'
export { Timer } from './Timer.model'
export { LeaveType } from './LeaveType.model'
export { LeaveRequest } from './LeaveRequest.model'
export { Holiday } from './Holiday.model'
export { CapacityAllocation } from './CapacityAllocation.model'

import { TimeEntry } from './TimeEntry.model'
import { Timesheet } from './Timesheet.model'
import { Timer } from './Timer.model'
import { LeaveType } from './LeaveType.model'
import { LeaveRequest } from './LeaveRequest.model'
import { Holiday } from './Holiday.model'
import { CapacityAllocation } from './CapacityAllocation.model'

export const registerTimesheetsModels = async (): Promise<void> => {
  // LeaveType + Holiday first since others may reference them.
  // Timer before TimeEntry since TimeEntry references Timer; Timesheet
  // before TimeEntry; LeaveType before LeaveRequest.
  const models = [
    Holiday,
    LeaveType,
    LeaveRequest,
    Timesheet,
    Timer,
    TimeEntry,
    CapacityAllocation,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
