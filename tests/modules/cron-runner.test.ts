/**
 * CronRunner tests — validates cron expression matching logic.
 * These tests run without a database (pure logic).
 */
import { describe, it, expect } from 'vitest'

// Import CronRunner directly to test its static cronMatches method
import { CronRunner } from '../../modules/cron/src/CronRunner'

describe('CronRunner.cronMatches', () => {
  // Helper to create a Date for a specific time
  const makeDate = (min: number, hour: number, day: number, month: number, dow: number) => {
    // dow: 0=Sunday, 1=Monday, ..., 6=Saturday
    // We need to find a date that matches the given dow
    const d = new Date(2026, month - 1, day, hour, min, 0, 0)
    return d
  }

  // ─── Wildcard ─────────────────────────────────────────────

  it('matches "* * * * *" for any time', () => {
    const d = new Date(2026, 2, 15, 10, 30) // March 15, 2026 10:30
    expect(CronRunner.cronMatches('* * * * *', d)).toBe(true)
  })

  // ─── Exact minute ─────────────────────────────────────────

  it('matches exact minute', () => {
    const d = new Date(2026, 0, 1, 0, 30) // 00:30
    expect(CronRunner.cronMatches('30 * * * *', d)).toBe(true)
    expect(CronRunner.cronMatches('31 * * * *', d)).toBe(false)
  })

  // ─── Exact hour ───────────────────────────────────────────

  it('matches exact hour', () => {
    const d = new Date(2026, 0, 1, 14, 0) // 14:00
    expect(CronRunner.cronMatches('0 14 * * *', d)).toBe(true)
    expect(CronRunner.cronMatches('0 15 * * *', d)).toBe(false)
  })

  // ─── Step expressions ─────────────────────────────────────

  it('matches step expression */5 for minutes', () => {
    const d0 = new Date(2026, 0, 1, 0, 0)   // minute 0
    const d5 = new Date(2026, 0, 1, 0, 5)   // minute 5
    const d10 = new Date(2026, 0, 1, 0, 10) // minute 10
    const d3 = new Date(2026, 0, 1, 0, 3)   // minute 3

    expect(CronRunner.cronMatches('*/5 * * * *', d0)).toBe(true)
    expect(CronRunner.cronMatches('*/5 * * * *', d5)).toBe(true)
    expect(CronRunner.cronMatches('*/5 * * * *', d10)).toBe(true)
    expect(CronRunner.cronMatches('*/5 * * * *', d3)).toBe(false)
  })

  it('matches step expression */15 for minutes', () => {
    expect(CronRunner.cronMatches('*/15 * * * *', new Date(2026, 0, 1, 0, 0))).toBe(true)
    expect(CronRunner.cronMatches('*/15 * * * *', new Date(2026, 0, 1, 0, 15))).toBe(true)
    expect(CronRunner.cronMatches('*/15 * * * *', new Date(2026, 0, 1, 0, 30))).toBe(true)
    expect(CronRunner.cronMatches('*/15 * * * *', new Date(2026, 0, 1, 0, 45))).toBe(true)
    expect(CronRunner.cronMatches('*/15 * * * *', new Date(2026, 0, 1, 0, 7))).toBe(false)
  })

  // ─── Range expressions ────────────────────────────────────

  it('matches range expression 1-5 for day of week', () => {
    // 2026-03-16 is a Monday (dow=1), 2026-03-21 is a Saturday (dow=6), 2026-03-22 is Sunday (dow=0)
    const monday = new Date(2026, 2, 16, 10, 0)    // Monday
    const saturday = new Date(2026, 2, 21, 10, 0)   // Saturday
    const sunday = new Date(2026, 2, 22, 10, 0)     // Sunday

    expect(CronRunner.cronMatches('0 10 * * 1-5', monday)).toBe(true)
    expect(CronRunner.cronMatches('0 10 * * 1-5', saturday)).toBe(false)
    expect(CronRunner.cronMatches('0 10 * * 1-5', sunday)).toBe(false)
  })

  it('matches range for hours', () => {
    expect(CronRunner.cronMatches('0 9-17 * * *', new Date(2026, 0, 1, 9, 0))).toBe(true)
    expect(CronRunner.cronMatches('0 9-17 * * *', new Date(2026, 0, 1, 17, 0))).toBe(true)
    expect(CronRunner.cronMatches('0 9-17 * * *', new Date(2026, 0, 1, 8, 0))).toBe(false)
    expect(CronRunner.cronMatches('0 9-17 * * *', new Date(2026, 0, 1, 18, 0))).toBe(false)
  })

  // ─── Comma-separated ──────────────────────────────────────

  it('matches comma-separated values', () => {
    expect(CronRunner.cronMatches('0,15,30,45 * * * *', new Date(2026, 0, 1, 0, 0))).toBe(true)
    expect(CronRunner.cronMatches('0,15,30,45 * * * *', new Date(2026, 0, 1, 0, 15))).toBe(true)
    expect(CronRunner.cronMatches('0,15,30,45 * * * *', new Date(2026, 0, 1, 0, 30))).toBe(true)
    expect(CronRunner.cronMatches('0,15,30,45 * * * *', new Date(2026, 0, 1, 0, 10))).toBe(false)
  })

  // ─── Day of month ─────────────────────────────────────────

  it('matches specific day of month', () => {
    expect(CronRunner.cronMatches('0 0 1 * *', new Date(2026, 0, 1, 0, 0))).toBe(true)   // Jan 1
    expect(CronRunner.cronMatches('0 0 1 * *', new Date(2026, 0, 15, 0, 0))).toBe(false) // Jan 15
  })

  // ─── Month ────────────────────────────────────────────────

  it('matches specific month', () => {
    expect(CronRunner.cronMatches('0 0 * 1 *', new Date(2026, 0, 1, 0, 0))).toBe(true)   // January
    expect(CronRunner.cronMatches('0 0 * 6 *', new Date(2026, 0, 1, 0, 0))).toBe(false)  // Not June
    expect(CronRunner.cronMatches('0 0 * 6 *', new Date(2026, 5, 1, 0, 0))).toBe(true)   // June
  })

  // ─── Complex expressions ──────────────────────────────────

  it('matches "0 9 * * 1-5" (9 AM weekdays)', () => {
    const mondayAt9 = new Date(2026, 2, 16, 9, 0) // Monday March 16
    const mondayAt10 = new Date(2026, 2, 16, 10, 0)
    const sundayAt9 = new Date(2026, 2, 22, 9, 0) // Sunday

    expect(CronRunner.cronMatches('0 9 * * 1-5', mondayAt9)).toBe(true)
    expect(CronRunner.cronMatches('0 9 * * 1-5', mondayAt10)).toBe(false)
    expect(CronRunner.cronMatches('0 9 * * 1-5', sundayAt9)).toBe(false)
  })

  // ─── Edge cases ───────────────────────────────────────────

  it('returns false for invalid expression (too few fields)', () => {
    expect(CronRunner.cronMatches('* * *', new Date())).toBe(false)
    expect(CronRunner.cronMatches('', new Date())).toBe(false)
  })

  it('handles midnight correctly', () => {
    const midnight = new Date(2026, 0, 1, 0, 0)
    expect(CronRunner.cronMatches('0 0 * * *', midnight)).toBe(true)
  })

  it('handles end-of-hour correctly', () => {
    const min59 = new Date(2026, 0, 1, 23, 59)
    expect(CronRunner.cronMatches('59 23 * * *', min59)).toBe(true)
  })
})
