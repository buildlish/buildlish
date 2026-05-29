import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CourseCategory } from './CourseCategory.model'
export { Course } from './Course.model'
export { CourseModule } from './CourseModule.model'
export { LearningPath } from './LearningPath.model'
export { LearningEnrollment } from './LearningEnrollment.model'
export { LearningRecord } from './LearningRecord.model'
export { Certification } from './Certification.model'
export { EmployeeCertification } from './EmployeeCertification.model'

import { CourseCategory } from './CourseCategory.model'
import { Course } from './Course.model'
import { CourseModule } from './CourseModule.model'
import { LearningPath } from './LearningPath.model'
import { LearningEnrollment } from './LearningEnrollment.model'
import { LearningRecord } from './LearningRecord.model'
import { Certification } from './Certification.model'
import { EmployeeCertification } from './EmployeeCertification.model'

export const registerLearningModels = async (): Promise<void> => {
  const models = [CourseCategory, Course, CourseModule, LearningPath, LearningEnrollment, LearningRecord, Certification, EmployeeCertification]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
