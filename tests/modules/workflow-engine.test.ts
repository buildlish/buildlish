/**
 * Workflow engine tests — ExpressionEngine, NodeRegistry, built-in nodes.
 * Pure logic tests, no database required.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ─── ExpressionEngine Tests ─────────────────────────────────

describe('ExpressionEngine', () => {
  let ExpressionEngine: any

  beforeEach(async () => {
    const mod = await import('../../modules/workflow/src/ExpressionEngine')
    ExpressionEngine = mod.ExpressionEngine
  })

  it('resolves simple trigger data references', () => {
    const engine = new ExpressionEngine(new Map(), { email: 'test@example.com', name: 'John' }, {})
    expect(engine.resolve('{{trigger.email}}')).toBe('test@example.com')
    expect(engine.resolve('{{trigger.name}}')).toBe('John')
  })

  it('resolves nested trigger data', () => {
    const engine = new ExpressionEngine(new Map(), { data: { user: { id: 42 } } }, {})
    expect(engine.resolve('{{trigger.data.user.id}}')).toBe(42)
  })

  it('resolves node output references', () => {
    const outputs = new Map()
    outputs.set('http_request', { items: [{ statusCode: 200, data: { result: 'ok' } }] })

    const engine = new ExpressionEngine(outputs, {}, {})
    expect(engine.resolve('{{nodes.http_request.output.data.result}}')).toBe('ok')
    expect(engine.resolve('{{nodes.http_request.output.statusCode}}')).toBe(200)
  })

  it('resolves $now to an ISO timestamp', () => {
    const engine = new ExpressionEngine(new Map(), {}, {})
    const result = engine.resolve('{{$now}}')
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('resolves $today to a date string', () => {
    const engine = new ExpressionEngine(new Map(), {}, {})
    const result = engine.resolve('{{$today}}')
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('resolves $execution metadata', () => {
    const engine = new ExpressionEngine(new Map(), {}, { executionId: 'exec-123' })
    expect(engine.resolve('{{$execution.executionId}}')).toBe('exec-123')
  })

  it('resolves inline expressions within strings', () => {
    const engine = new ExpressionEngine(new Map(), { name: 'Alice', role: 'Admin' }, {})
    expect(engine.resolve('Hello {{trigger.name}}, you are {{trigger.role}}')).toBe('Hello Alice, you are Admin')
  })

  it('preserves type for full-expression values', () => {
    const engine = new ExpressionEngine(new Map(), { count: 42, active: true }, {})
    expect(engine.resolve('{{trigger.count}}')).toBe(42)
    expect(engine.resolve('{{trigger.active}}')).toBe(true)
  })

  it('returns empty string for undefined references in inline mode', () => {
    const engine = new ExpressionEngine(new Map(), {}, {})
    expect(engine.resolve('Value: {{trigger.nonexistent}}')).toBe('Value: ')
  })

  it('resolves objects recursively', () => {
    const engine = new ExpressionEngine(new Map(), { email: 'a@b.com', subject: 'Hi' }, {})
    const result = engine.resolve({
      to: '{{trigger.email}}',
      subject: '{{trigger.subject}}',
      nested: { value: '{{trigger.email}}' },
    })
    expect(result.to).toBe('a@b.com')
    expect(result.subject).toBe('Hi')
    expect(result.nested.value).toBe('a@b.com')
  })

  it('resolves arrays recursively', () => {
    const engine = new ExpressionEngine(new Map(), { name: 'Test' }, {})
    const result = engine.resolve(['{{trigger.name}}', 'literal', '{{trigger.name}}'])
    expect(result).toEqual(['Test', 'literal', 'Test'])
  })

  it('passes through non-expression values', () => {
    const engine = new ExpressionEngine(new Map(), {}, {})
    expect(engine.resolve(42)).toBe(42)
    expect(engine.resolve(true)).toBe(true)
    expect(engine.resolve(null)).toBe(null)
    expect(engine.resolve('plain string')).toBe('plain string')
  })
})

// ─── NodeRegistry Tests ─────────────────────────────────────

describe('NodeRegistry', () => {
  let NodeRegistry: any

  beforeEach(async () => {
    const mod = await import('../../modules/workflow/src/NodeRegistry')
    NodeRegistry = mod.NodeRegistry
  })

  it('registers and retrieves node types', () => {
    const mockNode = {
      type: 'test_node',
      category: 'action',
      name: 'Test Node',
      description: 'A test node',
      inputs: 1,
      outputs: 1,
      execute: vi.fn(),
    }

    NodeRegistry.register(mockNode)
    expect(NodeRegistry.get('test_node')).toBe(mockNode)
  })

  it('lists all registered types', () => {
    const types = NodeRegistry.listTypes()
    expect(Array.isArray(types)).toBe(true)
  })

  it('toSchema returns structured node info', () => {
    const schema = NodeRegistry.toSchema()
    expect(Array.isArray(schema)).toBe(true)
    if (schema.length > 0) {
      expect(schema[0]).toHaveProperty('type')
      expect(schema[0]).toHaveProperty('category')
      expect(schema[0]).toHaveProperty('name')
    }
  })
})

// ─── Built-in Node Tests ────────────────────────────────────

describe('Built-in Nodes', () => {
  describe('IfNode', () => {
    let IfNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/logic/IfNode')
      IfNode = new mod.IfNode()
    })

    it('routes to true when condition matches', async () => {
      const result = await IfNode.execute(
        { items: [{ status: 'active', name: 'Test' }], metadata: {} },
        { field: 'status', operator: '=', value: 'active' },
        {} as any
      )
      expect(result.routeTo).toBe('true')
      expect(result.items).toEqual([{ status: 'active', name: 'Test' }])
    })

    it('routes to false when condition fails', async () => {
      const result = await IfNode.execute(
        { items: [{ status: 'inactive' }], metadata: {} },
        { field: 'status', operator: '=', value: 'active' },
        {} as any
      )
      expect(result.routeTo).toBe('false')
    })

    it('supports contains operator', async () => {
      const result = await IfNode.execute(
        { items: [{ email: 'john@example.com' }], metadata: {} },
        { field: 'email', operator: 'contains', value: 'example' },
        {} as any
      )
      expect(result.routeTo).toBe('true')
    })

    it('supports is_empty operator', async () => {
      const result = await IfNode.execute(
        { items: [{ name: '' }], metadata: {} },
        { field: 'name', operator: 'is_empty', value: null },
        {} as any
      )
      expect(result.routeTo).toBe('true')
    })
  })

  describe('SwitchNode', () => {
    let SwitchNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/logic/SwitchNode')
      SwitchNode = new mod.SwitchNode()
    })

    it('routes to matching case', async () => {
      const result = await SwitchNode.execute(
        { items: [{ type: 'email' }], metadata: {} },
        {
          field: 'type',
          cases: [
            { value: 'sms', output: 'sms' },
            { value: 'email', output: 'email' },
            { value: 'push', output: 'push' },
          ],
          fallback: 'default',
        },
        {} as any
      )
      expect(result.routeTo).toBe('email')
    })

    it('routes to fallback when no match', async () => {
      const result = await SwitchNode.execute(
        { items: [{ type: 'webhook' }], metadata: {} },
        {
          field: 'type',
          cases: [{ value: 'email', output: 'email' }],
          fallback: 'other',
        },
        {} as any
      )
      expect(result.routeTo).toBe('other')
    })
  })

  describe('FilterNode', () => {
    let FilterNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/logic/FilterNode')
      FilterNode = new mod.FilterNode()
    })

    it('filters items by equality', async () => {
      const result = await FilterNode.execute(
        { items: [{ status: 'active' }, { status: 'inactive' }, { status: 'active' }], metadata: {} },
        { field: 'status', operator: '=', value: 'active' },
        {} as any
      )
      expect(result.items).toHaveLength(2)
      expect(result.items.every((i: any) => i.status === 'active')).toBe(true)
    })

    it('filters with is_not_empty', async () => {
      const result = await FilterNode.execute(
        { items: [{ name: 'Alice' }, { name: '' }, { name: 'Bob' }], metadata: {} },
        { field: 'name', operator: 'is_not_empty', value: null },
        {} as any
      )
      expect(result.items).toHaveLength(2)
    })
  })

  describe('SetFieldsNode', () => {
    let SetFieldsNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/data/SetFieldsNode')
      SetFieldsNode = new mod.SetFieldsNode()
    })

    it('merges new fields into items', async () => {
      const result = await SetFieldsNode.execute(
        { items: [{ name: 'Test' }], metadata: {} },
        { fields: { status: 'processed', priority: 1 } },
        {} as any
      )
      expect(result.items[0]).toEqual({ name: 'Test', status: 'processed', priority: 1 })
    })

    it('replaces all fields when mode is replace', async () => {
      const result = await SetFieldsNode.execute(
        { items: [{ name: 'Test', old: 'field' }], metadata: {} },
        { fields: { newField: 'value' }, mode: 'replace' },
        {} as any
      )
      expect(result.items[0]).toEqual({ newField: 'value' })
    })
  })

  describe('AggregateNode', () => {
    let AggregateNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/data/AggregateNode')
      AggregateNode = new mod.AggregateNode()
    })

    it('counts items when no operations specified', async () => {
      const result = await AggregateNode.execute(
        { items: [{}, {}, {}], metadata: {} },
        {},
        {} as any
      )
      expect(result.items[0].count).toBe(3)
    })

    it('computes sum and average', async () => {
      const result = await AggregateNode.execute(
        { items: [{ amount: 10 }, { amount: 20 }, { amount: 30 }], metadata: {} },
        {
          operations: [
            { field: 'amount', operation: 'sum', alias: 'total' },
            { field: 'amount', operation: 'avg', alias: 'average' },
            { field: 'amount', operation: 'min', alias: 'min_amount' },
            { field: 'amount', operation: 'max', alias: 'max_amount' },
          ],
        },
        {} as any
      )
      expect(result.items[0].total).toBe(60)
      expect(result.items[0].average).toBe(20)
      expect(result.items[0].min_amount).toBe(10)
      expect(result.items[0].max_amount).toBe(30)
    })
  })

  describe('SortNode', () => {
    let SortNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/data/SortNode')
      SortNode = new mod.SortNode()
    })

    it('sorts ascending by default', async () => {
      const result = await SortNode.execute(
        { items: [{ name: 'Charlie' }, { name: 'Alice' }, { name: 'Bob' }], metadata: {} },
        { field: 'name' },
        {} as any
      )
      expect(result.items.map((i: any) => i.name)).toEqual(['Alice', 'Bob', 'Charlie'])
    })

    it('sorts descending', async () => {
      const result = await SortNode.execute(
        { items: [{ score: 5 }, { score: 10 }, { score: 1 }], metadata: {} },
        { field: 'score', direction: 'desc' },
        {} as any
      )
      expect(result.items.map((i: any) => i.score)).toEqual([10, 5, 1])
    })
  })

  describe('RemoveDuplicatesNode', () => {
    let RemoveDuplicatesNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/data/RemoveDuplicatesNode')
      RemoveDuplicatesNode = new mod.RemoveDuplicatesNode()
    })

    it('removes duplicate items by field', async () => {
      const result = await RemoveDuplicatesNode.execute(
        { items: [
          { email: 'a@b.com', name: 'Alice' },
          { email: 'c@d.com', name: 'Bob' },
          { email: 'a@b.com', name: 'Alice Dup' },
        ], metadata: {} },
        { field: 'email' },
        {} as any
      )
      expect(result.items).toHaveLength(2)
      expect(result.items[0].name).toBe('Alice')
    })
  })

  describe('StopErrorNode', () => {
    let StopErrorNode: any

    beforeEach(async () => {
      const mod = await import('../../modules/workflow/src/nodes/logic/StopErrorNode')
      StopErrorNode = new mod.StopErrorNode()
    })

    it('throws an error with custom message', async () => {
      await expect(StopErrorNode.execute(
        { items: [{}], metadata: {} },
        { message: 'Validation failed: missing required fields' },
        {} as any
      )).rejects.toThrow('Validation failed: missing required fields')
    })
  })
})

// ─── CredentialVault Tests ──────────────────────────────────

describe('CredentialVault', () => {
  let CredentialVault: any

  beforeEach(async () => {
    const mod = await import('../../modules/workflow/src/CredentialVault')
    CredentialVault = mod.CredentialVault
  })

  it('encrypts and decrypts data correctly', () => {
    const data = { apiKey: 'sk-test-12345', secret: 'my-secret-value' }
    const encrypted = CredentialVault.encrypt(data)

    expect(typeof encrypted).toBe('string')
    expect(encrypted).not.toContain('sk-test-12345')

    const decrypted = CredentialVault.decrypt(encrypted)
    expect(decrypted).toEqual(data)
  })

  it('produces different ciphertext for same data (random IV)', () => {
    const data = { key: 'value' }
    const enc1 = CredentialVault.encrypt(data)
    const enc2 = CredentialVault.encrypt(data)
    expect(enc1).not.toBe(enc2) // Different IVs
  })

  it('handles complex nested data', () => {
    const data = {
      oauth: {
        clientId: 'client-123',
        clientSecret: 'secret-456',
        tokens: { access: 'at-789', refresh: 'rt-012' },
      },
      scopes: ['read', 'write'],
    }
    const encrypted = CredentialVault.encrypt(data)
    const decrypted = CredentialVault.decrypt(encrypted)
    expect(decrypted).toEqual(data)
  })
})
