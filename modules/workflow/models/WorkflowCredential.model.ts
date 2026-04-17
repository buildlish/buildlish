import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'workflow_credentials',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class WorkflowCredential extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    credentialType: {
      type: 'enum',
      enumName: 'wf_cred_type_enum',
      enum: ['api_key', 'oauth2', 'basic_auth', 'bearer_token', 'custom_header', 'smtp', 'database'],
      required: true,
    },

    // AES-256 encrypted JSON blob
    encryptedData: { type: 'text', required: true },

    // Unencrypted metadata for display
    metadata: { type: 'jsonb' },

    // Which workflows reference this credential
    usedByWorkflows: { type: 'jsonb' },
  }

  static actions = {
    test_connection: {
      label: 'Test Connection',
      method: 'test_connection',
      multi: false,
    },
  }

  static async test_connection(ids: string[]): Promise<{ message: string }> {
    return { message: 'Connection test not yet implemented' }
  }
}
