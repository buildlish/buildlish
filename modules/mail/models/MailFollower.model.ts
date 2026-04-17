import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'mail_followers',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
})
export class MailFollower extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    model: { type: 'string', required: true, length: 100 },
    record_id: { type: 'string', required: true, length: 100 },

    user_id: {
      type: 'uuid',
      required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },
  }

  static indexes = [
    { columns: ['model', 'record_id', 'user_id'], unique: true },
    { columns: ['user_id'] },
    { columns: ['model', 'record_id'] },
  ]

  static relations = {
    user: { type: 'belongsTo', model: 'User', foreignKey: 'user_id' },
  }
}
