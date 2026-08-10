import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { TimesheetProject } from './TimesheetProject.model'
export { TimesheetTask } from './TimesheetTask.model'
export { TimesheetEntry } from './TimesheetEntry.model'
export { Timesheet } from './Timesheet.model'
export { TimesheetPolicy } from './TimesheetPolicy.model'

import { TimesheetProject } from './TimesheetProject.model'
import { TimesheetTask } from './TimesheetTask.model'
import { TimesheetEntry } from './TimesheetEntry.model'
import { Timesheet } from './Timesheet.model'
import { TimesheetPolicy } from './TimesheetPolicy.model'

export const registerTimesheetsModels = async (): Promise<void> => {
  const models = [TimesheetProject, TimesheetTask, TimesheetPolicy, Timesheet, TimesheetEntry]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
