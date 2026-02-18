import { BaseModel, FieldDefinition } from '@tedred/core'

export interface ModuleInterface {
  id?: string
  name: string
  code: string
  description?: string
  version: string
  type: 'system' | 'application' | 'addon'
  status: 'available' | 'installed' | 'disabled' | 'updating'
  isActive: boolean
  isSystem: boolean
  path: string
  dependencies: string[]
  author?: string
  category?: string
  iconUrl?: string
  screenshots?: string[]
  license?: string
  homepage?: string
  repository?: string
  keywords?: string[]
  installDate?: Date
  updateDate?: Date
  config?: Record<string, any>
  metadata?: Record<string, any>
  createdAt?: Date
  updatedAt?: Date
  createdBy?: string
  updatedBy?: string
}

export class ModuleModel extends BaseModel implements ModuleInterface {
  public name!: string
  public code!: string
  public description?: string
  public version!: string
  public type!: 'system' | 'application' | 'addon'
  public status!: 'available' | 'installed' | 'disabled' | 'updating'
  public isActive!: boolean
  public isSystem!: boolean
  public path!: string
  public dependencies!: string[]
  public author?: string
  public category?: string
  public iconUrl?: string
  public screenshots?: string[]
  public license?: string
  public homepage?: string
  public repository?: string
  public keywords?: string[]
  public installDate?: Date
  public updateDate?: Date
  public config?: Record<string, any>
  public metadata?: Record<string, any>

  static getTableName(): string {
    return 'modules'
  }

  static getFieldDefinitions(): Record<string, FieldDefinition> {
    return {
      id: {
        type: 'uuid',
        primary: true,
        default: 'gen_random_uuid()'
      },
      name: {
        type: 'string',
        length: 100,
        required: true
      },
      code: {
        type: 'string',
        length: 50,
        required: true,
        unique: true
      },
      description: {
        type: 'text'
      },
      version: {
        type: 'string',
        length: 20,
        required: true
      },
      type: {
        type: 'enum',
        enumName: 'module_type_enum',
        enum: ['system', 'application', 'addon'],
        default: 'application'
      },
      status: {
        type: 'enum',
        enumName: 'module_status_enum',
        enum: ['available', 'installed', 'disabled', 'updating'],
        default: 'available'
      },
      isActive: {
        type: 'boolean',
        default: true
      },
      isSystem: {
        type: 'boolean',
        default: false
      },
      path: {
        type: 'string',
        length: 500,
        required: true
      },
      dependencies: {
        type: 'jsonb',
        default: '[]'
      },
      author: {
        type: 'string',
        length: 100
      },
      category: {
        type: 'string',
        length: 50
      },
      iconUrl: {
        type: 'text'
      },
      screenshots: {
        type: 'jsonb'
      },
      license: {
        type: 'string',
        length: 50
      },
      homepage: {
        type: 'text'
      },
      repository: {
        type: 'text'
      },
      keywords: {
        type: 'jsonb'
      },
      installDate: {
        type: 'datetime'
      },
      updateDate: {
        type: 'datetime'
      },
      config: {
        type: 'jsonb'
      },
      metadata: {
        type: 'jsonb'
      },
      createdAt: {
        type: 'datetime',
        default: 'CURRENT_TIMESTAMP'
      },
      updatedAt: {
        type: 'datetime',
        default: 'CURRENT_TIMESTAMP'
      },
      createdBy: {
        type: 'uuid'
      },
      updatedBy: {
        type: 'uuid'
      }
    }
  }

  static getIndexes(): Array<{
    name: string
    fields: string[]
    unique?: boolean
  }> {
    return [
      {
        name: 'modules_code_unique',
        fields: ['code'],
        unique: true
      },
      {
        name: 'modules_status_idx',
        fields: ['status']
      },
      {
        name: 'modules_type_idx',
        fields: ['type']
      },
      {
        name: 'modules_active_idx',
        fields: ['isActive']
      }
    ]
  }
}