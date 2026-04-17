import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'mail_messages',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  ai: {
    description: 'A message in the internal mail/chatter system. Can be an email, internal note, notification, or comment. Links polymorphically to any record via model + record_id.',
    module: 'mail',
    nameField: 'subject',
    summaryFields: ['subject', 'message_type', 'status', 'author_id', 'model', 'record_id'],
    fields: {
      subject: { description: 'Message subject line', role: 'name' },
      body: { description: 'Message content (HTML)', role: 'description' },
      message_type: { description: 'Type of message: email, internal note, notification, or comment', role: 'category' },
      status: { description: 'Delivery status', role: 'status' },
      author_id: { description: 'User who wrote the message', role: 'reference' },
      model: { description: 'Target model this message is attached to (polymorphic)' },
      record_id: { description: 'Target record ID (polymorphic)' },
      channel_id: { description: 'Discussion channel', role: 'reference' },
    },
  },
})
export class MailMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    subject: { type: 'string', length: 500 },
    body: { type: 'text' },

    message_type: {
      type: 'enum',
      enumName: 'mail_message_type_enum',
      enum: ['email', 'internal', 'notification', 'comment'],
      default: 'internal',
      required: true,
    },

    author_id: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
    },

    // Polymorphic link to any record
    model: { type: 'string', length: 100 },
    record_id: { type: 'string', length: 100 },

    // Threading
    parent_id: {
      type: 'uuid',
      reference: { table: 'mail_messages', field: 'id', onDelete: 'CASCADE' },
    },

    starred: { type: 'boolean', default: false },

    // Email fields
    email_from: { type: 'string', length: 255 },
    email_to: { type: 'text' },
    email_cc: { type: 'text' },

    status: {
      type: 'enum',
      enumName: 'mail_message_status_enum',
      enum: ['draft', 'outgoing', 'sent', 'received', 'error'],
      default: 'sent',
    },

    // Channel association
    channel_id: {
      type: 'uuid',
      reference: { table: 'mail_channels', field: 'id', onDelete: 'SET NULL' },
    },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['author_id'] },
    { columns: ['model', 'record_id'] },
    { columns: ['parent_id'] },
    { columns: ['channel_id'] },
    { columns: ['message_type'] },
  ]

  static relations = {
    author: { type: 'belongsTo', model: 'User', foreignKey: 'author_id' },
    parent: { type: 'belongsTo', model: 'MailMessage', foreignKey: 'parent_id' },
    replies: { type: 'hasMany', model: 'MailMessage', foreignKey: 'parent_id' },
    channel: { type: 'belongsTo', model: 'MailChannel', foreignKey: 'channel_id' },
  }
}
