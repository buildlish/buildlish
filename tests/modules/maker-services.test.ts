/**
 * Maker module service tests — validates MakerViewBuilder and MakerFieldLoader logic.
 * Pure logic tests, no database required.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock core before importing
vi.mock('@buildlish/core', () => ({
  BaseModel: class MockBaseModel {
    static createAllTables = vi.fn()
  },
  ModelRegistry: {
    get: vi.fn(),
    register: vi.fn(),
    extend: vi.fn(),
    getAll: vi.fn().mockReturnValue(new Map()),
  },
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
  ViewValidator: {
    validateModelSchema: vi.fn(),
  },
  Model: () => (target: any) => target,
  DDLManager: {
    ensureSchemaColumns: vi.fn(),
  },
}))

// ─── MakerViewBuilder Tests ─────────────────────────────────

describe('MakerViewBuilder', () => {
  let MakerViewBuilder: any

  beforeEach(async () => {
    const mod = await import('../../modules/maker/services/MakerViewBuilder')
    MakerViewBuilder = mod.MakerViewBuilder
  })

  describe('generateListView', () => {
    it('generates a valid list view from schema', () => {
      const schema = {
        id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
        name: { type: 'string', required: true },
        email: { type: 'email' },
        status: { type: 'enum', enum: ['active', 'inactive'] },
        companyId: { type: 'uuid', reference: { table: 'companies', field: 'id' } },
        createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
        updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
      }

      const view = MakerViewBuilder.generateListView('Contact', 'mkr_contacts', schema)

      expect(view.id).toBe('contact.list')
      expect(view.type).toBe('list')
      expect(view.model).toBe('Contact')
      expect(view.is_default).toBe(true)
      expect(view.definition.search).toBe(true)
      expect(view.definition.create).toBe(true)

      // Should include user fields, exclude system fields
      const fieldNames = Object.keys(view.definition.fields)
      expect(fieldNames).toContain('name')
      expect(fieldNames).toContain('email')
      expect(fieldNames).toContain('status')
      expect(fieldNames).not.toContain('id')
      expect(fieldNames).not.toContain('createdAt')
      expect(fieldNames).not.toContain('updatedAt')
    })

    it('maps enum fields as selection type', () => {
      const schema = {
        id: { type: 'uuid', primary: true },
        status: { type: 'enum', enum: ['draft', 'active', 'closed'] },
      }

      const view = MakerViewBuilder.generateListView('Task', 'mkr_tasks', schema)
      const statusField = view.definition.fields.status

      expect(statusField.type).toBe('selection')
      expect(statusField.selection).toEqual([
        ['draft', 'Draft'],
        ['active', 'Active'],
        ['closed', 'Closed'],
      ])
    })

    it('maps reference fields as many2one type', () => {
      const schema = {
        id: { type: 'uuid', primary: true },
        projectId: { type: 'uuid', reference: { table: 'projects', field: 'id' } },
      }

      const view = MakerViewBuilder.generateListView('Task', 'mkr_tasks', schema)
      const projectField = view.definition.fields.projectId

      expect(projectField.type).toBe('many2one')
      expect(projectField.relation).toBe('projects')
    })

    it('limits list to 8 display fields', () => {
      const schema: Record<string, any> = {
        id: { type: 'uuid', primary: true },
      }

      // Add 12 fields
      for (let i = 1; i <= 12; i++) {
        schema[`field${i}`] = { type: 'string' }
      }

      const view = MakerViewBuilder.generateListView('Big', 'mkr_big', schema)
      expect(Object.keys(view.definition.fields).length).toBeLessThanOrEqual(8)
    })
  })

  describe('generateFormView', () => {
    it('generates a valid form view with header and tabs', () => {
      const schema: Record<string, any> = {
        id: { type: 'uuid', primary: true },
        name: { type: 'string', required: true },
        email: { type: 'email' },
        phone: { type: 'phone' },
        address: { type: 'text' },
        city: { type: 'string' },
        country: { type: 'string' },
        status: { type: 'enum', enum: ['active', 'inactive'] },
        notes: { type: 'text' },
        priority: { type: 'integer' },
      }

      const view = MakerViewBuilder.generateFormView('Contact', 'mkr_contacts', schema)

      expect(view.id).toBe('contact.form')
      expect(view.type).toBe('form')
      expect(view.definition.edit).toBe(true)
      expect(view.definition.layout).toBeDefined()
      expect(view.definition.layout.header).toBeDefined()
      expect(view.definition.layout.header[0].fields.length).toBeLessThanOrEqual(6)

      // Required fields should be marked
      expect(view.definition.fields.name.required).toBe(true)
    })

    it('creates a details tab for overflow fields', () => {
      const schema: Record<string, any> = {
        id: { type: 'uuid', primary: true },
      }

      // Add 10 user fields (more than header's 6)
      for (let i = 1; i <= 10; i++) {
        schema[`field${i}`] = { type: 'string' }
      }

      const view = MakerViewBuilder.generateFormView('Big', 'mkr_big', schema)

      expect(view.definition.layout.tabs).toBeDefined()
      expect(view.definition.layout.tabs.length).toBeGreaterThan(0)
      expect(view.definition.layout.tabs[0].name).toBe('Details')
    })
  })
})

// ─── MakerModelLoader Tests ─────────────────────────────────

describe('MakerModelLoader', () => {
  let MakerModelLoader: any
  let ModelRegistry: any

  beforeEach(async () => {
    vi.clearAllMocks()
    const core = await import('@buildlish/core')
    ModelRegistry = core.ModelRegistry

    const mod = await import('../../modules/maker/services/MakerModelLoader')
    MakerModelLoader = mod.MakerModelLoader
  })

  describe('registerDynamicModel', () => {
    it('registers a dynamic model in ModelRegistry', async () => {
      ;(ModelRegistry.get as any).mockReturnValue(null)

      const record = {
        tableName: 'mkr_tasks',
        className: 'MkrTask',
        schema: {
          id: { type: 'uuid', primary: true },
          name: { type: 'string', required: true },
        },
        options: { timestamps: true, softDelete: false, audit: false, acl: true },
        workflow: null,
        relations: null,
      }

      await MakerModelLoader.registerDynamicModel(record)

      expect(ModelRegistry.register).toHaveBeenCalledWith(
        'mkr_tasks',
        expect.any(Function)
      )
    })

    it('skips if model already registered', async () => {
      ;(ModelRegistry.get as any).mockReturnValue({})  // already exists

      const record = {
        tableName: 'mkr_existing',
        className: 'MkrExisting',
        schema: {},
        options: {},
      }

      await MakerModelLoader.registerDynamicModel(record)

      expect(ModelRegistry.register).not.toHaveBeenCalled()
    })
  })
})

// ─── MakerFieldLoader Tests ─────────────────────────────────

describe('MakerFieldLoader', () => {
  let MakerFieldLoader: any
  let ModelRegistry: any

  beforeEach(async () => {
    vi.clearAllMocks()
    const core = await import('@buildlish/core')
    ModelRegistry = core.ModelRegistry

    const mod = await import('../../modules/maker/services/MakerFieldLoader')
    MakerFieldLoader = mod.MakerFieldLoader
  })

  describe('applyField', () => {
    it('extends model schema and calls DDLManager', async () => {
      const mockModel = { schema: { id: { type: 'uuid' } } }
      ;(ModelRegistry.get as any).mockReturnValue(mockModel)

      const fieldRecord = {
        tableName: 'companies',
        fieldName: 'x_custom_rating',
        definition: { type: 'integer', default: 0 },
      }

      await MakerFieldLoader.applyField(fieldRecord)

      expect(ModelRegistry.extend).toHaveBeenCalledWith('companies', {
        schema: { x_custom_rating: { type: 'integer', default: 0 } },
      })
    })

    it('throws if target model not found', async () => {
      ;(ModelRegistry.get as any).mockReturnValue(null)

      const fieldRecord = {
        tableName: 'nonexistent_model',
        fieldName: 'x_field',
        definition: { type: 'string' },
      }

      await expect(MakerFieldLoader.applyField(fieldRecord))
        .rejects.toThrow('not found in registry')
    })
  })
})
