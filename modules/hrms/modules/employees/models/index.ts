import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Department } from './Department.model'
export { JobPosition } from './JobPosition.model'
export { Employee } from './Employee.model'
export { EmploymentContract } from './EmploymentContract.model'
export { EmployeeSkill } from './EmployeeSkill.model'
export { HrSettings } from './HrSettings.model'
export { EmployeeDependent } from './EmployeeDependent.model'
export { EmployeeBankAccount } from './EmployeeBankAccount.model'
export { EmergencyContact } from './EmergencyContact.model'
export { GovernmentId } from './GovernmentId.model'
export { Branch } from './Branch.model'
export { BranchRegistrationKind } from './BranchRegistrationKind.model'
export { BranchRegistration } from './BranchRegistration.model'

import { Department } from './Department.model'
import { JobPosition } from './JobPosition.model'
import { Employee } from './Employee.model'
import { EmploymentContract } from './EmploymentContract.model'
import { EmployeeSkill } from './EmployeeSkill.model'
import { HrSettings } from './HrSettings.model'
import { EmployeeDependent } from './EmployeeDependent.model'
import { EmployeeBankAccount } from './EmployeeBankAccount.model'
import { EmergencyContact } from './EmergencyContact.model'
import { GovernmentId } from './GovernmentId.model'
import { Branch } from './Branch.model'
import { BranchRegistrationKind } from './BranchRegistrationKind.model'
import { BranchRegistration } from './BranchRegistration.model'

export const registerEmployeesModels = async (): Promise<void> => {
  const models = [Department, JobPosition, Branch, BranchRegistrationKind, BranchRegistration, Employee, EmploymentContract, EmployeeSkill, HrSettings, EmployeeDependent, EmployeeBankAccount, EmergencyContact, GovernmentId]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
