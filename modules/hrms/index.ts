/**
 * HRMS — umbrella module.
 *
 * Holds no models or APIs itself. Acts as the organisational parent for
 * the sub-modules under `./modules/`:
 *
 *   hrms.employees     — Departments, job positions, employee directory, contracts
 *   hrms.attendance    — Shifts, check-in / check-out, rosters
 *   hrms.leaves        — Leave types, allocations, requests, public holidays
 *   hrms.payroll       — Salary structures, components, payroll runs, payslips
 *   hrms.recruitment   — Job openings, applicants, interview pipeline
 *
 * Each sub-module is registered as a first-class module by the
 * ModuleLoader (parent manifest declares `submodules: true`), so they
 * carry their own lifecycle, models, views, menus, i18n, and APIs.
 */
import { logger } from '@buildlish/core'

export class HrmsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[HRMS] Umbrella module ready — sub-modules load independently')
    this.initialized = true
  }

  static async generateApis(): Promise<void> {
    // No APIs — sub-modules mount their own
  }

  static async seed(): Promise<void> {
    // No data — sub-modules seed their own
  }
}
