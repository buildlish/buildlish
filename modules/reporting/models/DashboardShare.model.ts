import { BaseModel, Model } from '@buildlish/core'

/**
 * Dashboard Share — explicit sharing grant.
 * Users / roles / public-link tokens that can read/edit a dashboard.
 */
@Model({
  tableName: 'rep_dashboard_shares',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DashboardShare extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    dashboardId: { type: 'uuid', required: true, reference: { table: 'rep_dashboards', field: 'id', onDelete: 'CASCADE' } },

    granteeType: {
      type: 'enum',
      enumName: 'rep_share_grantee_enum',
      enum: ['user', 'role', 'group', 'public_link', 'partner_portal'],
      required: true,
    },
    granteeUserId: { type: 'uuid' },
    granteeRoleId: { type: 'uuid' },
    publicLinkToken: { type: 'string', length: 200 },
    publicLinkExpiresAt: { type: 'datetime' },

    permission: {
      type: 'enum',
      enumName: 'rep_share_permission_enum',
      enum: ['view', 'comment', 'edit'],
      default: 'view',
      required: true,
    },
  }

  static indexes = [
    { columns: ['dashboardId'] },
    { columns: ['granteeUserId'] },
    { columns: ['publicLinkToken'] },
  ]
}
