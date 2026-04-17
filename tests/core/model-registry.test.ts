/**
 * ModelRegistry tests — validates model registration, lookup, and extension.
 * Pure logic tests, no database required.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock the logger to avoid noise
vi.mock('@buildlish/core', async () => {
  const actual = await vi.importActual('@buildlish/core') as any
  return {
    ...actual,
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    },
    db: {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      execute: vi.fn().mockResolvedValue(0),
      getOne: vi.fn().mockResolvedValue(null),
      getMany: vi.fn().mockResolvedValue([]),
    },
  }
})

import { ModelRegistry, BaseModel } from '@buildlish/core'

// Create test model classes
class TestModel extends BaseModel {
  static options = {
    tableName: 'test_models',
    timestamps: true,
    softDelete: false,
    audit: false,
    multiTenant: false,
    acl: false,
  }

  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    status: { type: 'enum', enum: ['active', 'inactive'] },
  }
}

class AnotherModel extends BaseModel {
  static options = {
    tableName: 'another_models',
    timestamps: true,
    softDelete: false,
    audit: false,
    multiTenant: false,
    acl: false,
  }

  static schema = {
    id: { type: 'uuid', primary: true },
    title: { type: 'string' },
  }
}

describe('ModelRegistry', () => {
  beforeEach(() => {
    ModelRegistry.clear()
  })

  describe('register & get', () => {
    it('registers and retrieves a model', () => {
      ModelRegistry.register('test_models', TestModel as any)

      const retrieved = ModelRegistry.get('test_models')
      expect(retrieved).toBe(TestModel)
    })

    it('returns undefined for unregistered model', () => {
      expect(ModelRegistry.get('nonexistent')).toBeUndefined()
    })

    it('registers multiple models', () => {
      ModelRegistry.register('test_models', TestModel as any)
      ModelRegistry.register('another_models', AnotherModel as any)

      expect(ModelRegistry.get('test_models')).toBe(TestModel)
      expect(ModelRegistry.get('another_models')).toBe(AnotherModel)
    })

    it('overwrites existing registration', () => {
      ModelRegistry.register('test_models', TestModel as any)
      ModelRegistry.register('test_models', AnotherModel as any)

      expect(ModelRegistry.get('test_models')).toBe(AnotherModel)
    })
  })

  describe('deregister', () => {
    it('removes a registered model', () => {
      ModelRegistry.register('test_models', TestModel as any)
      const result = ModelRegistry.deregister('test_models')

      expect(result).toBe(true)
      expect(ModelRegistry.get('test_models')).toBeUndefined()
    })

    it('returns false for unregistered model', () => {
      expect(ModelRegistry.deregister('nonexistent')).toBe(false)
    })
  })

  describe('list & getAll', () => {
    it('lists all registered model names', () => {
      ModelRegistry.register('test_models', TestModel as any)
      ModelRegistry.register('another_models', AnotherModel as any)

      const names = ModelRegistry.list()
      expect(names).toContain('test_models')
      expect(names).toContain('another_models')
      expect(names.length).toBe(2)
    })

    it('getAll returns a Map of all models', () => {
      ModelRegistry.register('test_models', TestModel as any)
      ModelRegistry.register('another_models', AnotherModel as any)

      const all = ModelRegistry.getAll()
      expect(all.size).toBe(2)
      expect(all.get('test_models')).toBe(TestModel)
    })
  })

  describe('clear', () => {
    it('removes all registrations', () => {
      ModelRegistry.register('test_models', TestModel as any)
      ModelRegistry.register('another_models', AnotherModel as any)
      ModelRegistry.clear()

      expect(ModelRegistry.list()).toEqual([])
      expect(ModelRegistry.get('test_models')).toBeUndefined()
    })
  })

  describe('extend', () => {
    it('extends a model schema with new fields', () => {
      ModelRegistry.register('test_models', TestModel as any)
      ModelRegistry.extend('test_models', {
        module: 'test_extension',
        fields: { x_custom: { type: 'string' } },
      })

      const model = ModelRegistry.get('test_models') as any
      expect(model.schema.x_custom).toBeDefined()
      expect(model.schema.x_custom.type).toBe('string')
    })

    it('queues extensions for unregistered models', () => {
      // Extend a model that doesn't exist yet
      ModelRegistry.extend('future_model', {
        module: 'test',
        fields: { x_field: { type: 'integer' } },
      })

      // Model is not registered yet, no error
      expect(ModelRegistry.get('future_model')).toBeUndefined()
    })
  })
})
