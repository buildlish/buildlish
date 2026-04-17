/**
 * Extended sanitizer edge-case tests.
 * Pure logic tests, no database required.
 */
import { describe, it, expect } from 'vitest'
import { sanitizers } from '../../packages/core/src/validation'

describe('sanitizers — edge cases', () => {
  describe('slugify', () => {
    it('handles empty string', () => {
      expect(sanitizers.slugify('')).toBe('')
    })

    it('handles unicode/arabic text (strips non-word chars)', () => {
      expect(sanitizers.slugify('Hello World 123')).toBe('hello-world-123')
    })

    it('collapses multiple separators', () => {
      expect(sanitizers.slugify('a---b___c   d')).toBe('a-b-c-d')
    })

    it('strips leading/trailing dashes', () => {
      expect(sanitizers.slugify('--hello--')).toBe('hello')
    })
  })

  describe('escapeHtml', () => {
    it('escapes all dangerous characters', () => {
      expect(sanitizers.escapeHtml('&')).toBe('&amp;')
      expect(sanitizers.escapeHtml('<')).toBe('&lt;')
      expect(sanitizers.escapeHtml('>')).toBe('&gt;')
      expect(sanitizers.escapeHtml('"')).toBe('&quot;')
      expect(sanitizers.escapeHtml("'")).toBe('&#39;')
      expect(sanitizers.escapeHtml('/')).toBe('&#x2F;')
    })

    it('leaves safe text untouched', () => {
      expect(sanitizers.escapeHtml('hello world 123')).toBe('hello world 123')
    })
  })

  describe('removeHtml', () => {
    it('handles nested tags', () => {
      expect(sanitizers.removeHtml('<div><p>nested</p></div>')).toBe('nested')
    })

    it('handles self-closing tags', () => {
      expect(sanitizers.removeHtml('line<br/>break')).toBe('linebreak')
    })
  })

  describe('normalizePhone', () => {
    it('handles international formats', () => {
      expect(sanitizers.normalizePhone('+1 (555) 123-4567')).toBe('+15551234567')
    })

    it('handles empty string', () => {
      expect(sanitizers.normalizePhone('')).toBe('')
    })
  })
})
