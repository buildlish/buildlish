import { BaseModel, Model } from '@buildlish/core'

/**
 * Portal Visit — analytics row for every page view in the client portal.
 * Used for engagement reporting ("the customer opened the dashboard 5
 * times but never opened the budget tab") and to drive the "Last seen"
 * timestamp on Collaborators.
 */
@Model({
  tableName: 'project_portal_visits',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class ProjectPortalVisit extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    userId:    { type: 'uuid', required: true,
                 reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    projectId: { type: 'uuid',
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },

    page:      { type: 'string', required: true, length: 100,
                 help: 'projects | project_detail | tasks | milestones | documents | timesheets | invoices' },
    routePath: { type: 'string', length: 500 },
    referrer:  { type: 'string', length: 500 },
    durationMs:{ type: 'integer' },

    deviceKind: {
      type: 'enum',
      enumName: 'portal_visit_device_enum',
      enum: ['desktop', 'tablet', 'mobile', 'unknown'],
      default: 'unknown',
    },
    ipAddress:  { type: 'string', length: 60 },
    userAgent:  { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['userId', 'createdAt'] },
    { columns: ['projectId', 'createdAt'] },
    { columns: ['page'] },
  ]
}
