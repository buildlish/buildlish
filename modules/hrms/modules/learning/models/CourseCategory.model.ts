import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'hr_course_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CourseCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    parentId: { type: 'uuid', reference: { table: 'hr_course_categories', field: 'id', onDelete: 'SET NULL' } },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
  ]
}
