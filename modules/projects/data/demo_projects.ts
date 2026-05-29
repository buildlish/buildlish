/**
 * Demo projects so the kanban isn't empty on fresh install.
 */
export default {
  model: 'projects',
  noupdate: true,
  records: [
    { xmlid: 'projects.demo_website',  code: 'PRJ-001', name: 'Marketing Website Redesign',  state: 'in_progress', stageId: 'ref:projects.stage_in_progress', priority: 'high',     billingType: 'fixed_price',        budgetAmount: 45000,  progressPercent: 65, color: '#3b82f6', isBillable: true, isActive: true, description: 'Full rebuild of the public marketing site on Next.js + Buildlish CMS' },
    { xmlid: 'projects.demo_mobile',   code: 'PRJ-002', name: 'iOS App v2.0',                state: 'in_progress', stageId: 'ref:projects.stage_in_progress', priority: 'critical', billingType: 'time_and_materials', budgetAmount: 120000, progressPercent: 40, color: '#a855f7', isBillable: true, isActive: true, hourlyRate: 150, description: 'Major rewrite of native iOS application with new design system' },
    { xmlid: 'projects.demo_warehouse',code: 'PRJ-003', name: 'New Warehouse Fit-out',        state: 'in_progress', stageId: 'ref:projects.stage_planning',    priority: 'normal',   billingType: 'fixed_price',        budgetAmount: 850000, progressPercent: 15, color: '#f59e0b', isBillable: false, isActive: true, description: 'Build out RUH-02 warehouse: shelving, dock equipment, WMS rollout' },
    { xmlid: 'projects.demo_erp',      code: 'PRJ-004', name: 'ERP Migration',               state: 'in_progress', stageId: 'ref:projects.stage_review',      priority: 'high',     billingType: 'milestone',          budgetAmount: 250000, progressPercent: 80, color: '#0ea5e9', isBillable: true, isActive: true, description: 'Migrate from legacy Odoo to Buildlish ERP' },
    { xmlid: 'projects.demo_brand',    code: 'PRJ-005', name: 'Brand Refresh',               state: 'draft',       stageId: 'ref:projects.stage_discovery',   priority: 'normal',   billingType: 'fixed_price',        budgetAmount: 30000,  progressPercent: 0,  color: '#ec4899', isBillable: true, isActive: true, description: 'Logo, colors, voice & tone refresh' },
    { xmlid: 'projects.demo_q4camp',   code: 'PRJ-006', name: 'Q4 Marketing Campaign',       state: 'completed',   stageId: 'ref:projects.stage_launched',    priority: 'normal',   billingType: 'fixed_price',        budgetAmount: 15000,  progressPercent: 100, color: '#22c55e', isBillable: true, isActive: true, description: 'Multi-channel Q4 campaign — ran Oct-Dec 2025' },
    { xmlid: 'projects.demo_ai',       code: 'PRJ-007', name: 'AI Sales Assistant',          state: 'in_progress', stageId: 'ref:projects.stage_in_progress', priority: 'critical', billingType: 'retainer',            budgetAmount: 200000, progressPercent: 30, color: '#8b5cf6', isBillable: true, isActive: true, retainerAmount: 25000, description: 'LLM-based sales assistant embedded in CRM' },
    { xmlid: 'projects.demo_audit',    code: 'PRJ-008', name: 'Compliance Audit 2026',       state: 'draft',       stageId: 'ref:projects.stage_idea',        priority: 'high',     billingType: 'none',                budgetAmount: 0,      progressPercent: 0,  color: '#64748b', isBillable: false, isActive: true, description: 'SOC 2 + ISO 27001 audit preparation' },
  ],
}
