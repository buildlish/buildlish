/**
 * HRMS — umbrella module.
 *
 * Holds no models or APIs itself. Acts as the organisational parent for
 * the sub-modules under `./modules/`:
 *
 *   Foundations
 *   hrms.employees      — Branches, registrations, departments, positions, employees, contracts, dependents, bank accounts, government IDs
 *   hrms.attendance     — Shifts, check-in/out, rosters, forecasts, shift preferences, swap marketplace, AI auto-scheduling
 *   hrms.leaves         — Leave types, allocations, requests, public holidays, comp-off, encashment, policies
 *   hrms.payroll        — Salary structures, components, payroll runs, payslips, gratuity, income-tax slabs
 *
 *   Talent
 *   hrms.recruitment    — Requisitions, job openings, applicants, interviews, offers, staffing plans
 *   hrms.onboarding     — Onboarding plans, tasks, templates, exit interviews
 *   hrms.performance    — Cycles, goals, KPIs, appraisals, 360 feedback, PIPs
 *   hrms.talent_review  — Competency frameworks, employee competencies, career paths, succession plans, 9-box, talent pools
 *   hrms.compensation   — Pay grades, salary bands, revisions, bonuses, equity, increment cycles
 *   hrms.totalrewards   — Market benchmarks, pay equity, total rewards statements
 *
 *   Employee experience
 *   hrms.engagement     — Surveys, engagement drivers/scores, kudos, recognition, announcements
 *   hrms.checkins       — Weekly check-ins, 1:1s, high-fives, development goals, career conversations
 *   hrms.retention      — Retention scoring, risk signals, drivers, alerts, stay interviews
 *   hrms.learning       — Courses, learning paths, enrollments, certifications, records
 *   hrms.lifecycle      — Change events, promotions, transfers, appointment letters, grievances, F&F
 *   hrms.expenses       — Expense reports, lines, categories, policies
 *   hrms.loans          — Loan products, applications, agreements, repayments, salary advance
 *   hrms.documents      — Document vault, templates, requests, acknowledgements, HR letters
 *
 *   AI-native additions (Sprint 2)
 *   hrms.benefits       — Carriers, plans, enrollment windows, enrollments, claims + AI plan-recommender
 *   hrms.timesheets     — Projects, tasks, weekly timesheets + AI autofill / anomaly detection / categorisation
 *   hrms.cases          — HR helpdesk / grievance / whistleblower + AI triage / KB-grounded reply drafts
 *   hrms.assets         — Physical + digital asset lifecycle + AI provisioning / orphan detection / refresh forecast
 *   hrms.contractors    — Non-employee workforce + AI misclassification-risk / burn forecast / invoice anomaly
 *   hrms.analytics      — Headcount planning, KPI snapshots, dashboards, saved reports + AI narrative + anomaly + intervention
 *
 * Each sub-module registers file-system AI skills under
 * `modules/hrms/modules/{sub}/ai/skills/*.ts` — SkillRegistry discovers
 * them at boot and they show up in the AssistantPanel automatically.
 *
 * Every sub-module is registered as a first-class module by the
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
