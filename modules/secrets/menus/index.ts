import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Secrets',
    code: 'secrets_root',
    icon: 'key-round',
    sequence: 5,
    metadata: { defaultOpen: true },
    children: [
      { name: 'All Secrets', code: 'secrets_all', model: 'Secret', view_id: 'secret.list', view_type: 'list', icon: 'key', sequence: 1 },
      { name: 'Vaults', code: 'secret_vaults', model: 'SecretVault', view_id: 'secretvault.list', view_type: 'list', icon: 'lock', sequence: 2 },
      { name: 'Shares', code: 'secret_shares', model: 'SecretShare', view_id: 'secretshare.list', view_type: 'list', icon: 'users', sequence: 3 },
    ],
  },
  {
    name: 'Security',
    code: 'secrets_security',
    icon: 'shield-check',
    sequence: 10,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Audit Log', code: 'secret_access_logs', model: 'SecretAccessLog', view_id: 'secretaccesslog.list', view_type: 'list', icon: 'history', sequence: 1 },
      { name: 'Encryption Keys', code: 'encryption_keys', model: 'EncryptionKey', view_id: 'encryptionkey.list', view_type: 'list', icon: 'key-square', sequence: 2 },
    ],
  },
]
