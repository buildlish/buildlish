import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Shift } from './Shift.model'
export { Attendance } from './Attendance.model'
export { ShiftRoster } from './ShiftRoster.model'
export { EmployeeCheckin } from './EmployeeCheckin.model'
export { AttendanceRequest } from './AttendanceRequest.model'
export { AttendanceDevice } from './AttendanceDevice.model'
export { EmployeeDeviceEnrolment } from './EmployeeDeviceEnrolment.model'
export { EmployeeShiftPreference } from './EmployeeShiftPreference.model'
export { ScheduleForecast } from './ScheduleForecast.model'
export { AutoSchedulingRun } from './AutoSchedulingRun.model'
export { SchedulingPolicy } from './SchedulingPolicy.model'
export { ShiftSwapRequest } from './ShiftSwapRequest.model'

import { Shift } from './Shift.model'
import { Attendance } from './Attendance.model'
import { ShiftRoster } from './ShiftRoster.model'
import { EmployeeCheckin } from './EmployeeCheckin.model'
import { AttendanceRequest } from './AttendanceRequest.model'
import { AttendanceDevice } from './AttendanceDevice.model'
import { EmployeeDeviceEnrolment } from './EmployeeDeviceEnrolment.model'
import { EmployeeShiftPreference } from './EmployeeShiftPreference.model'
import { ScheduleForecast } from './ScheduleForecast.model'
import { AutoSchedulingRun } from './AutoSchedulingRun.model'
import { SchedulingPolicy } from './SchedulingPolicy.model'
import { ShiftSwapRequest } from './ShiftSwapRequest.model'

export const registerAttendanceModels = async (): Promise<void> => {
  const models = [Shift, Attendance, ShiftRoster, EmployeeCheckin, AttendanceRequest, AttendanceDevice, EmployeeDeviceEnrolment, EmployeeShiftPreference, ScheduleForecast, SchedulingPolicy, AutoSchedulingRun, ShiftSwapRequest]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
