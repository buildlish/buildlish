import { BaseModel, Model } from '@buildlish/core'

/**
 * Course module — the lesson / chapter inside a course. The course is
 * the assignable unit; the module is the consumable unit. Tracked
 * separately so a learner's `LearningRecord` can capture progress
 * per-lesson without bloating the parent record.
 */
@Model({
  tableName: 'hr_course_modules',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CourseModule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    courseId: { type: 'uuid', required: true, reference: { table: 'hr_courses', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    sequence: { type: 'integer', default: 10 },
    moduleKind: {
      type: 'enum',
      enumName: 'hr_course_module_kind_enum',
      enum: ['video', 'reading', 'quiz', 'assignment', 'live_session', 'lab', 'discussion', 'survey', 'scorm_package', 'external_resource'],
      default: 'video',
    },

    contentUrl: { type: 'string', length: 500 },
    contentBody: { type: 'text' },
    durationMinutes: { type: 'integer' },
    scormPackageUrl: { type: 'string', length: 500 },

    isMandatory: { type: 'boolean', default: true },
    passingScore: { type: 'decimal', precision: 5, scale: 2 },
    maxAttempts: { type: 'integer' },

    instructorNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['courseId', 'sequence'] },
    { columns: ['moduleKind'] },
  ]
}
