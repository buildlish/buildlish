/**
 * DomainEngine tests — validates domain expression evaluation and SQL compilation.
 * These tests run without a database connection (pure logic).
 */
import { describe, it, expect } from 'vitest'
import { DomainEngine, isDomainLeaf, isDomainAND, isDomainOR, isDomainNOT } from '@buildlish/core'

// ─── Type Guards ────────────────────────────────────────────

describe('Domain type guards', () => {
  it('isDomainLeaf recognizes a leaf [field, op, value]', () => {
    expect(isDomainLeaf(['status', '=', 'active'])).toBe(true)
    expect(isDomainLeaf(['age', '>', 18])).toBe(true)
  })

  it('isDomainLeaf rejects non-leaf', () => {
    expect(isDomainLeaf({ AND: [] })).toBe(false)
    expect(isDomainLeaf({ OR: [] })).toBe(false)
  })

  it('isDomainAND recognizes AND', () => {
    expect(isDomainAND({ AND: [['status', '=', 'active']] })).toBe(true)
  })

  it('isDomainOR recognizes OR', () => {
    expect(isDomainOR({ OR: [['status', '=', 'active']] })).toBe(true)
  })

  it('isDomainNOT recognizes NOT', () => {
    expect(isDomainNOT({ NOT: ['status', '=', 'active'] })).toBe(true)
  })
})

// ─── Client-side evaluate() ─────────────────────────────────

describe('DomainEngine.evaluate', () => {
  const record = {
    id: '123',
    name: 'Test Company',
    status: 'active',
    country: 'SA',
    employees: 50,
    revenue: 1000000,
    isPublic: true,
    tags: ['tech', 'startup'],
    deletedAt: null,
  }

  it('returns true for empty domain', () => {
    expect(DomainEngine.evaluate([], record)).toBe(true)
  })

  it('evaluates = operator', () => {
    expect(DomainEngine.evaluate([['status', '=', 'active']], record)).toBe(true)
    expect(DomainEngine.evaluate([['status', '=', 'inactive']], record)).toBe(false)
  })

  it('evaluates != operator', () => {
    expect(DomainEngine.evaluate([['status', '!=', 'inactive']], record)).toBe(true)
    expect(DomainEngine.evaluate([['status', '!=', 'active']], record)).toBe(false)
  })

  it('evaluates > and < operators', () => {
    expect(DomainEngine.evaluate([['employees', '>', 10]], record)).toBe(true)
    expect(DomainEngine.evaluate([['employees', '>', 100]], record)).toBe(false)
    expect(DomainEngine.evaluate([['employees', '<', 100]], record)).toBe(true)
    expect(DomainEngine.evaluate([['employees', '<', 10]], record)).toBe(false)
  })

  it('evaluates >= and <= operators', () => {
    expect(DomainEngine.evaluate([['employees', '>=', 50]], record)).toBe(true)
    expect(DomainEngine.evaluate([['employees', '>=', 51]], record)).toBe(false)
    expect(DomainEngine.evaluate([['employees', '<=', 50]], record)).toBe(true)
    expect(DomainEngine.evaluate([['employees', '<=', 49]], record)).toBe(false)
  })

  it('evaluates "in" operator', () => {
    expect(DomainEngine.evaluate([['country', 'in', ['SA', 'AE', 'US']]], record)).toBe(true)
    expect(DomainEngine.evaluate([['country', 'in', ['UK', 'DE']]], record)).toBe(false)
  })

  it('evaluates "not in" operator', () => {
    expect(DomainEngine.evaluate([['country', 'not in', ['UK', 'DE']]], record)).toBe(true)
    expect(DomainEngine.evaluate([['country', 'not in', ['SA', 'AE']]], record)).toBe(false)
  })

  it('evaluates "like" / "ilike" operator (SQL LIKE patterns with %)', () => {
    expect(DomainEngine.evaluate([['name', 'ilike', '%test%']], record)).toBe(true)
    expect(DomainEngine.evaluate([['name', 'ilike', '%COMPANY%']], record)).toBe(true)
    expect(DomainEngine.evaluate([['name', 'ilike', 'Test Company']], record)).toBe(true)
    expect(DomainEngine.evaluate([['name', 'ilike', '%xyz%']], record)).toBe(false)
  })

  it('evaluates "is null" operator', () => {
    expect(DomainEngine.evaluate([['deletedAt', 'is null', null]], record)).toBe(true)
    expect(DomainEngine.evaluate([['name', 'is null', null]], record)).toBe(false)
  })

  it('evaluates "is not null" operator', () => {
    expect(DomainEngine.evaluate([['name', 'is not null', null]], record)).toBe(true)
    expect(DomainEngine.evaluate([['deletedAt', 'is not null', null]], record)).toBe(false)
  })

  it('evaluates multiple conditions as AND', () => {
    expect(DomainEngine.evaluate([
      ['status', '=', 'active'],
      ['employees', '>', 10],
      ['country', '=', 'SA'],
    ], record)).toBe(true)

    expect(DomainEngine.evaluate([
      ['status', '=', 'active'],
      ['employees', '>', 100],  // fails
    ], record)).toBe(false)
  })

  it('evaluates AND expression', () => {
    expect(DomainEngine.evaluate({
      AND: [
        ['status', '=', 'active'],
        ['employees', '>=', 50],
      ],
    }, record)).toBe(true)
  })

  it('evaluates OR expression', () => {
    expect(DomainEngine.evaluate({
      OR: [
        ['status', '=', 'inactive'],
        ['employees', '>=', 50],
      ],
    }, record)).toBe(true)

    expect(DomainEngine.evaluate({
      OR: [
        ['status', '=', 'inactive'],
        ['employees', '>', 100],
      ],
    }, record)).toBe(false)
  })

  it('evaluates NOT expression', () => {
    expect(DomainEngine.evaluate({
      NOT: ['status', '=', 'inactive'],
    }, record)).toBe(true)

    expect(DomainEngine.evaluate({
      NOT: ['status', '=', 'active'],
    }, record)).toBe(false)
  })

  it('evaluates nested AND/OR/NOT', () => {
    expect(DomainEngine.evaluate({
      AND: [
        ['status', '=', 'active'],
        {
          OR: [
            ['employees', '>', 100],
            ['country', '=', 'SA'],
          ],
        },
      ],
    }, record)).toBe(true)
  })

  it('evaluates built-in context variables', () => {
    // $company_id resolves from context.companyId
    expect(DomainEngine.evaluate(
      [['id', '=', '$company_id']],
      { id: 'comp-1' },
      { companyId: 'comp-1' }
    )).toBe(true)

    expect(DomainEngine.evaluate(
      [['id', '=', '$company_id']],
      { id: 'comp-1' },
      { companyId: 'comp-2' }
    )).toBe(false)
  })
})

// ─── SQL Compilation ────────────────────────────────────────

describe('DomainEngine.toSQL', () => {
  it('returns 1=1 for empty domain', () => {
    const result = DomainEngine.toSQL([], 'companies')
    expect(result.where).toBe('1=1')
    expect(result.params).toEqual([])
  })

  it('compiles a simple equality to SQL', () => {
    const result = DomainEngine.toSQL([['status', '=', 'active']], 'companies')
    expect(result.where).toContain('status')
    expect(result.where).toContain('=')
    expect(result.params).toContain('active')
  })

  it('compiles "in" to SQL', () => {
    const result = DomainEngine.toSQL([['country', 'in', ['SA', 'AE']]], 'companies')
    expect(result.where.toLowerCase()).toContain('in')
  })

  it('compiles "is null" to SQL', () => {
    const result = DomainEngine.toSQL([['deletedAt', 'is null', null]], 'companies')
    expect(result.where.toLowerCase()).toContain('is null')
  })

  it('compiles AND of multiple conditions', () => {
    const result = DomainEngine.toSQL([
      ['status', '=', 'active'],
      ['employees', '>', 10],
    ], 'companies')
    expect(result.where.toLowerCase()).toContain('and')
    expect(result.params.length).toBe(2)
  })

  it('compiles OR expression', () => {
    const result = DomainEngine.toSQL({
      OR: [
        ['status', '=', 'active'],
        ['status', '=', 'pending'],
      ],
    }, 'companies')
    expect(result.where.toLowerCase()).toContain('or')
  })

  it('compiles NOT expression', () => {
    const result = DomainEngine.toSQL({
      NOT: ['status', '=', 'deleted'],
    }, 'companies')
    expect(result.where.toLowerCase()).toContain('not')
  })

  it('handles paramOffset correctly', () => {
    const result = DomainEngine.toSQL(
      [['status', '=', 'active']],
      'companies',
      {},
      5
    )
    // Params should start at $6
    expect(result.where).toContain('$6')
  })

  it('resolves context variables in SQL', () => {
    const result = DomainEngine.toSQL(
      [['company_id', '=', '$company_id']],
      'users',
      { companyId: 'uuid-123' }
    )
    // Context variable resolved into params or inlined
    const hasInlineOrParam = result.where.includes('uuid-123') || result.params.includes('uuid-123')
    expect(hasInlineOrParam).toBe(true)
  })
})
