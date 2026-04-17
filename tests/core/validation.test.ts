/**
 * Validator & common schemas tests — validates the Zod-based validation system,
 * built-in schemas, and sanitizer functions.
 * Pure logic tests, no database required.
 */
import { describe, it, expect } from 'vitest'

// Import directly from source to avoid config initialization
import { Validator, commonSchemas, sanitizers, z } from '../../packages/core/src/validation'

// ─── Validator.validate ─────────────────────────────────────

describe('Validator.validate', () => {
  const userSchema = z.object({
    name: z.string().min(1),
    email: z.string().email(),
    age: z.number().int().positive(),
  })

  it('returns success for valid data', () => {
    const result = Validator.validate(userSchema, {
      name: 'Ali',
      email: 'ali@example.com',
      age: 25,
    })
    expect(result.success).toBe(true)
    expect(result.data).toEqual({ name: 'Ali', email: 'ali@example.com', age: 25 })
    expect(result.errors).toBeUndefined()
  })

  it('returns errors for invalid data', () => {
    const result = Validator.validate(userSchema, {
      name: '',
      email: 'not-an-email',
      age: -5,
    })
    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
    expect(result.errors!['name']).toBeDefined()
    expect(result.errors!['email']).toBeDefined()
    expect(result.errors!['age']).toBeDefined()
  })

  it('returns errors for missing required fields', () => {
    const result = Validator.validate(userSchema, {})
    expect(result.success).toBe(false)
    expect(Object.keys(result.errors!).length).toBeGreaterThan(0)
  })
})

// ─── Validator.validateAsync ────────────────────────────────

describe('Validator.validateAsync', () => {
  const schema = z.object({ value: z.number().positive() })

  it('resolves for valid data', async () => {
    const result = await Validator.validateAsync(schema, { value: 42 })
    expect(result.success).toBe(true)
    expect(result.data!.value).toBe(42)
  })

  it('returns errors for invalid data', async () => {
    const result = await Validator.validateAsync(schema, { value: -1 })
    expect(result.success).toBe(false)
    expect(result.errors).toBeDefined()
  })
})

// ─── Validator utilities ────────────────────────────────────

describe('Validator utilities', () => {
  it('partial makes all fields optional', () => {
    const schema = z.object({ name: z.string(), age: z.number() })
    const partialSchema = Validator.partial(schema)
    const result = Validator.validate(partialSchema, {})
    expect(result.success).toBe(true)
  })

  it('array wraps schema in array', () => {
    const schema = z.string()
    const arraySchema = Validator.array(schema)
    const result = Validator.validate(arraySchema, ['a', 'b', 'c'])
    expect(result.success).toBe(true)
    expect(result.data).toEqual(['a', 'b', 'c'])
  })

  it('intersection combines two schemas', () => {
    const schemaA = z.object({ a: z.string() })
    const schemaB = z.object({ b: z.number() })
    const combined = Validator.intersection(schemaA, schemaB)
    const result = Validator.validate(combined, { a: 'hello', b: 42 })
    expect(result.success).toBe(true)
  })
})

// ─── Common Schemas ─────────────────────────────────────────

describe('commonSchemas', () => {
  it('uuid validates UUIDs', () => {
    expect(commonSchemas.uuid.safeParse('550e8400-e29b-41d4-a716-446655440000').success).toBe(true)
    expect(commonSchemas.uuid.safeParse('not-a-uuid').success).toBe(false)
  })

  it('email validates emails', () => {
    expect(commonSchemas.email.safeParse('test@example.com').success).toBe(true)
    expect(commonSchemas.email.safeParse('invalid').success).toBe(false)
  })

  it('url validates URLs', () => {
    expect(commonSchemas.url.safeParse('https://buildlish.com').success).toBe(true)
    expect(commonSchemas.url.safeParse('not-a-url').success).toBe(false)
  })

  it('slug validates slugs', () => {
    expect(commonSchemas.slug.safeParse('my-cool-slug').success).toBe(true)
    expect(commonSchemas.slug.safeParse('has spaces').success).toBe(false)
    expect(commonSchemas.slug.safeParse('UPPERCASE').success).toBe(false)
  })

  it('color validates hex colors', () => {
    expect(commonSchemas.color.safeParse('#ff0000').success).toBe(true)
    expect(commonSchemas.color.safeParse('#FFF').success).toBe(true)
    expect(commonSchemas.color.safeParse('red').success).toBe(false)
  })

  it('dateString validates YYYY-MM-DD', () => {
    expect(commonSchemas.dateString.safeParse('2026-04-17').success).toBe(true)
    expect(commonSchemas.dateString.safeParse('04/17/2026').success).toBe(false)
  })

  it('password requires complexity', () => {
    expect(commonSchemas.password.safeParse('Str0ng@Pass').success).toBe(true)
    expect(commonSchemas.password.safeParse('weak').success).toBe(false)
    expect(commonSchemas.password.safeParse('nouppercase1!').success).toBe(false)
  })

  it('username validates format', () => {
    expect(commonSchemas.username.safeParse('john_doe').success).toBe(true)
    expect(commonSchemas.username.safeParse('ab').success).toBe(false) // too short
    expect(commonSchemas.username.safeParse('has space').success).toBe(false)
  })

  it('port validates port range', () => {
    expect(commonSchemas.port.safeParse(3000).success).toBe(true)
    expect(commonSchemas.port.safeParse(0).success).toBe(false)
    expect(commonSchemas.port.safeParse(70000).success).toBe(false)
  })

  it('percentage validates 0-100', () => {
    expect(commonSchemas.percentage.safeParse(50).success).toBe(true)
    expect(commonSchemas.percentage.safeParse(-1).success).toBe(false)
    expect(commonSchemas.percentage.safeParse(101).success).toBe(false)
  })

  it('money validates amount + currency', () => {
    expect(commonSchemas.money.safeParse({ amount: 99.99, currency: 'SAR' }).success).toBe(true)
    expect(commonSchemas.money.safeParse({ amount: 10, currency: 'TOOLONG' }).success).toBe(false)
  })

  it('latitude/longitude validate ranges', () => {
    expect(commonSchemas.latitude.safeParse(24.7136).success).toBe(true)
    expect(commonSchemas.latitude.safeParse(91).success).toBe(false)
    expect(commonSchemas.longitude.safeParse(46.6753).success).toBe(true)
    expect(commonSchemas.longitude.safeParse(-181).success).toBe(false)
  })

  it('jwt validates JWT format', () => {
    expect(commonSchemas.jwt.safeParse('eyJhbGciOiJIUzI1NiJ9.eyJ0ZXN0IjoxfQ.signature').success).toBe(true)
    expect(commonSchemas.jwt.safeParse('not.a.valid jwt!').success).toBe(false)
  })
})

// ─── Sanitizers ─────────────────────────────────────────────

describe('sanitizers', () => {
  it('trim removes whitespace', () => {
    expect(sanitizers.trim('  hello  ')).toBe('hello')
  })

  it('lowercase/uppercase convert case', () => {
    expect(sanitizers.lowercase('HELLO')).toBe('hello')
    expect(sanitizers.uppercase('hello')).toBe('HELLO')
  })

  it('removeHtml strips HTML tags', () => {
    expect(sanitizers.removeHtml('<b>bold</b> text')).toBe('bold text')
    expect(sanitizers.removeHtml('<script>alert("xss")</script>')).toBe('alert("xss")')
  })

  it('escapeHtml escapes special characters', () => {
    expect(sanitizers.escapeHtml('<div>"hello"</div>')).toBe('&lt;div&gt;&quot;hello&quot;&lt;&#x2F;div&gt;')
  })

  it('normalizeEmail lowercases and trims', () => {
    expect(sanitizers.normalizeEmail('  Test@Example.COM  ')).toBe('test@example.com')
  })

  it('normalizePhone keeps only digits and +', () => {
    expect(sanitizers.normalizePhone('+966 (50) 123-4567')).toBe('+966501234567')
  })

  it('slugify converts text to slug', () => {
    expect(sanitizers.slugify('Hello World!')).toBe('hello-world')
    expect(sanitizers.slugify('  Multiple   Spaces  ')).toBe('multiple-spaces')
    expect(sanitizers.slugify('Special @#$ Characters')).toBe('special-characters')
  })
})
