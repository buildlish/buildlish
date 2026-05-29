/**
 * Seed recruitment stages — a sensible default 6-stage pipeline.
 */
export default {
  model: 'hr_recruitment_stages',
  noupdate: false,
  records: [
    { xmlid: 'hrrec.stage_new',         code: 'NEW',         name: 'New',                sequence: 10, color: '#94a3b8', isInitial: true,  isFinal: false, outcome: 'none',     isActive: true },
    { xmlid: 'hrrec.stage_screen',      code: 'SCREEN',      name: 'Recruiter screen',   sequence: 20, color: '#0ea5e9', isFinal: false, outcome: 'none',     isActive: true, requiresFeedback: true },
    { xmlid: 'hrrec.stage_phone',       code: 'PHONE',       name: 'Phone interview',    sequence: 30, color: '#6366f1', isFinal: false, outcome: 'none',     isActive: true, requiresFeedback: true },
    { xmlid: 'hrrec.stage_tech',        code: 'TECH',        name: 'Technical',          sequence: 40, color: '#a855f7', isFinal: false, outcome: 'none',     isActive: true, requiresFeedback: true },
    { xmlid: 'hrrec.stage_onsite',      code: 'ONSITE',      name: 'Onsite',             sequence: 50, color: '#ec4899', isFinal: false, outcome: 'none',     isActive: true, requiresFeedback: true },
    { xmlid: 'hrrec.stage_offer',       code: 'OFFER',       name: 'Offer',              sequence: 60, color: '#f59e0b', isFinal: false, outcome: 'none',     isActive: true },
    { xmlid: 'hrrec.stage_hired',       code: 'HIRED',       name: 'Hired',              sequence: 70, color: '#10b981', isFinal: true,  outcome: 'hired',    isActive: true },
    { xmlid: 'hrrec.stage_rejected',    code: 'REJECTED',    name: 'Rejected',           sequence: 80, color: '#ef4444', isFinal: true,  outcome: 'rejected', isActive: true },
    { xmlid: 'hrrec.stage_withdrawn',   code: 'WITHDRAWN',   name: 'Withdrawn',          sequence: 90, color: '#64748b', isFinal: true,  outcome: 'withdrawn',isActive: true },
  ],
}
