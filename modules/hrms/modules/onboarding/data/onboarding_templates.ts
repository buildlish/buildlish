/**
 * Default onboarding journey — the canonical 30-60-90 day template.
 * Every new tenant gets a working onboarding flow on day zero; HR can
 * clone + edit for role-specific variants.
 */
export default {
  model: 'hr_onboarding_templates',
  noupdate: false,
  records: [
    {
      xmlid: 'hronb.tpl_standard_onb',
      code: 'STANDARD_30_60_90',
      name: 'Standard 30-60-90 day onboarding',
      description: 'Default journey for new full-time hires across all functions. 90-day arc with structured pre-day-one, day-one, week-one, month-one and quarter-one milestones.',
      journeyType: 'onboarding',
      employmentType: 'any',
      durationDays: 90,
      autoStart: true,
      notifyManager: true,
      notifyBuddy: true,
      welcomeMessage: "Welcome to the team! Here's everything you need for a smooth first 90 days. Your buddy and manager are looking forward to meeting you.",
      priorityOrder: 100,
      isActive: true,
      version: 1,
    },
    {
      xmlid: 'hronb.tpl_intern_onb',
      code: 'INTERN_60_DAY',
      name: 'Intern — 60-day onboarding',
      description: 'Lighter onboarding for interns with structured first week + bi-weekly check-ins.',
      journeyType: 'onboarding',
      employmentType: 'intern',
      durationDays: 60,
      autoStart: true,
      notifyManager: true,
      notifyBuddy: true,
      priorityOrder: 50,
      isActive: true,
      version: 1,
    },
    {
      xmlid: 'hronb.tpl_standard_off',
      code: 'STANDARD_OFFBOARDING',
      name: 'Standard offboarding',
      description: 'Default offboarding for voluntary and involuntary separations — knowledge transfer, asset return, access removal, exit interview, FNF computation.',
      journeyType: 'offboarding',
      employmentType: 'any',
      durationDays: 30,
      autoStart: true,
      notifyManager: true,
      priorityOrder: 100,
      isActive: true,
      version: 1,
    },
  ],
}
