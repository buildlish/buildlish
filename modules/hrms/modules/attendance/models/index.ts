import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Shift } from './Shift.model'
export { Attendance } from './Attendance.model'
export { ShiftRoster } from './ShiftRoster.model'
export { EmployeeCheckin } from './EmployeeCheckin.model'
export { AttendanceRequest } from './AttendanceRequest.model'

import { Shift } from './Shift.model'
import { Attendance } from './Attendance.model'
import { ShiftRoster } from './ShiftRoster.model'
import { EmployeeCheckin } from './EmployeeCheckin.model'
import { AttendanceRequest } from './AttendanceRequest.model'

export const registerAttendanceModels = async (): Promise<void> => {
  const models = [Shift, Attendance, ShiftRoster, EmployeeCheckin, AttendanceRequest]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
