/**
 * Global catalog of on-demand HR letters. Everything HR issues on
 * request or in response to a lifecycle event (excluding hire/promo
 * lifecycle letters, which flow through `hr.lifecycle`).
 *
 * SLA hours + validity + approval flags are chosen from mainstream
 * HRMS defaults (ZenHR, HiBob, Bamboo, Namely, Zoho People) — orgs
 * can override per tenant without a code change.
 */
export default {
  model: 'hr_hr_letter_types',
  noupdate: true,
  records: [
    // ─── Income + financial ──────────────────────────────────────
    { xmlid: 'hrdocs.letter_salary_certificate', code: 'SAL_CERT', name: 'Salary Certificate', letterKind: 'salary_certificate', category: 'income_financial', isRequestable: true, isSelfService: true, autoIssueOnRequest: true, requiresHrApproval: false, turnaroundSlaHours: 24, validityDays: 90, maxRequestsPerYear: 12, sequence: 10, description: 'Standard employer-issued salary letter for bank/loan/rental applications.', icon: 'file-check', requiresOfficialLetterhead: true, requiresBranchStamp: true },
    { xmlid: 'hrdocs.letter_salary_transfer_certificate', code: 'SAL_TRANS_CERT', name: 'Salary Transfer Certificate', letterKind: 'salary_transfer_certificate', category: 'income_financial', autoIssueOnRequest: false, requiresHrApproval: true, turnaroundSlaHours: 48, validityDays: 90, sequence: 11, icon: 'banknote' },
    { xmlid: 'hrdocs.letter_bank_loan_support', code: 'BANK_LOAN_LETTER', name: 'Bank Loan Support Letter', letterKind: 'bank_loan_support', category: 'income_financial', autoIssueOnRequest: false, requiresManagerApproval: true, requiresHrApproval: true, turnaroundSlaHours: 72, validityDays: 60, sequence: 12, icon: 'landmark' },
    { xmlid: 'hrdocs.letter_credit_card_support', code: 'CC_SUPPORT', name: 'Credit Card Support Letter', letterKind: 'credit_card_support', category: 'income_financial', autoIssueOnRequest: false, requiresHrApproval: true, turnaroundSlaHours: 48, validityDays: 60, sequence: 13, icon: 'credit-card' },
    { xmlid: 'hrdocs.letter_mortgage_support', code: 'MORTGAGE_LETTER', name: 'Mortgage Support Letter', letterKind: 'mortgage_support', category: 'income_financial', autoIssueOnRequest: false, requiresManagerApproval: true, requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 96, validityDays: 60, sequence: 14, icon: 'home' },
    { xmlid: 'hrdocs.letter_income_proof', code: 'INCOME_PROOF', name: 'Proof of Income', letterKind: 'income_proof', category: 'income_financial', autoIssueOnRequest: true, turnaroundSlaHours: 24, validityDays: 90, sequence: 15, icon: 'wallet' },

    // ─── Employment verification ─────────────────────────────────
    { xmlid: 'hrdocs.letter_employment_verification', code: 'EMP_VERIF', name: 'Employment Verification Letter', letterKind: 'employment_verification', category: 'employment_verification', autoIssueOnRequest: true, isSelfService: true, turnaroundSlaHours: 24, validityDays: 90, maxRequestsPerYear: 12, sequence: 20, icon: 'badge-check' },
    { xmlid: 'hrdocs.letter_employment_status', code: 'EMP_STATUS', name: 'Employment Status Letter', letterKind: 'employment_status_letter', category: 'employment_verification', autoIssueOnRequest: true, turnaroundSlaHours: 24, validityDays: 90, sequence: 21, icon: 'clipboard-list' },
    { xmlid: 'hrdocs.letter_experience_certificate', code: 'EXP_CERT', name: 'Experience Certificate', letterKind: 'experience_certificate', category: 'employment_verification', autoIssueOnRequest: false, requiresManagerApproval: true, requiresHrApproval: true, turnaroundSlaHours: 72, validityDays: 3650, sequence: 22, icon: 'award' },
    { xmlid: 'hrdocs.letter_service_certificate', code: 'SVC_CERT', name: 'Service Certificate', letterKind: 'service_certificate', category: 'employment_verification', requiresHrApproval: true, turnaroundSlaHours: 72, validityDays: 3650, sequence: 23, icon: 'medal' },
    { xmlid: 'hrdocs.letter_reference_letter', code: 'REF_LETTER', name: 'Reference Letter', letterKind: 'reference_letter', category: 'employment_verification', requiresManagerApproval: true, requiresHrApproval: true, turnaroundSlaHours: 120, validityDays: 730, sequence: 24, icon: 'user-check' },
    { xmlid: 'hrdocs.letter_character_reference', code: 'CHAR_REF', name: 'Character Reference', letterKind: 'character_reference', category: 'employment_verification', requiresManagerApproval: true, turnaroundSlaHours: 120, validityDays: 365, sequence: 25, icon: 'heart' },

    // ─── Immigration + travel ─────────────────────────────────────
    { xmlid: 'hrdocs.letter_noc', code: 'NOC', name: 'No Objection Certificate (NOC)', letterKind: 'no_objection_certificate', category: 'immigration_travel', requiresManagerApproval: true, requiresHrApproval: true, turnaroundSlaHours: 48, validityDays: 90, sequence: 30, icon: 'check-circle', description: 'Generic NOC used for embassy applications, driving license, sponsorships, side work approval, etc.' },
    { xmlid: 'hrdocs.letter_travel_noc', code: 'TRAVEL_NOC', name: 'Travel NOC', letterKind: 'travel_noc', category: 'immigration_travel', requiresManagerApproval: true, requiresHrApproval: true, turnaroundSlaHours: 48, validityDays: 90, sequence: 31, icon: 'plane' },
    { xmlid: 'hrdocs.letter_visa_support', code: 'VISA_SUPPORT', name: 'Consulate / Visa Support Letter', letterKind: 'consulate_visa_support', category: 'immigration_travel', requiresHrApproval: true, turnaroundSlaHours: 48, validityDays: 90, sequence: 32, icon: 'globe' },
    { xmlid: 'hrdocs.letter_embassy_invitation', code: 'EMBASSY_INV', name: 'Embassy Invitation Letter', letterKind: 'embassy_invitation', category: 'immigration_travel', requiresHrApproval: true, turnaroundSlaHours: 72, validityDays: 90, sequence: 33, icon: 'stamp' },
    { xmlid: 'hrdocs.letter_family_visa_support', code: 'FAMILY_VISA', name: 'Family Visa Support Letter', letterKind: 'family_visa_support', category: 'immigration_travel', requiresHrApproval: true, turnaroundSlaHours: 72, validityDays: 90, sequence: 34, icon: 'users' },
    { xmlid: 'hrdocs.letter_address_proof', code: 'ADDR_PROOF', name: 'Address / Residency Proof', letterKind: 'address_proof', category: 'immigration_travel', autoIssueOnRequest: true, turnaroundSlaHours: 24, validityDays: 90, sequence: 35, icon: 'map-pin' },
    { xmlid: 'hrdocs.letter_residency_proof', code: 'RESID_PROOF', name: 'Residency Proof Letter', letterKind: 'residency_proof', category: 'immigration_travel', turnaroundSlaHours: 24, validityDays: 90, sequence: 36, icon: 'home' },

    // ─── Career progression + change ─────────────────────────────
    { xmlid: 'hrdocs.letter_promotion_announcement', code: 'PROMO_ANN', name: 'Promotion Announcement Letter', letterKind: 'promotion_announcement', category: 'career_progression', isHrOnly: true, isSelfService: false, requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 168, validityDays: 3650, sequence: 40, icon: 'trending-up' },
    { xmlid: 'hrdocs.letter_increment_announcement', code: 'INCREMENT_ANN', name: 'Increment Announcement Letter', letterKind: 'increment_announcement', category: 'career_progression', isHrOnly: true, isSelfService: false, requiresHrApproval: true, requiresDirectorApproval: true, isConfidential: true, turnaroundSlaHours: 168, validityDays: 3650, sequence: 41, icon: 'arrow-up-circle' },
    { xmlid: 'hrdocs.letter_bonus_announcement', code: 'BONUS_ANN', name: 'Bonus Announcement Letter', letterKind: 'bonus_announcement', category: 'career_progression', isHrOnly: true, isSelfService: false, requiresHrApproval: true, isConfidential: true, turnaroundSlaHours: 120, validityDays: 3650, sequence: 42, icon: 'gift' },
    { xmlid: 'hrdocs.letter_transfer_letter', code: 'TRANSFER_LETTER', name: 'Transfer Letter', letterKind: 'transfer_letter', category: 'career_progression', isHrOnly: true, requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 168, sequence: 43, icon: 'shuffle' },
    { xmlid: 'hrdocs.letter_deputation_letter', code: 'DEPUTATION', name: 'Deputation Letter', letterKind: 'deputation_letter', category: 'career_progression', isHrOnly: true, requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 120, sequence: 44, icon: 'briefcase' },
    { xmlid: 'hrdocs.letter_business_trip', code: 'BIZ_TRIP_LETTER', name: 'Business Trip Letter', letterKind: 'business_trip_letter', category: 'career_progression', requiresManagerApproval: true, turnaroundSlaHours: 48, validityDays: 90, sequence: 45, icon: 'plane-takeoff' },
    { xmlid: 'hrdocs.letter_wfh_confirmation', code: 'WFH_CONFIRM', name: 'Work-from-Home Confirmation', letterKind: 'work_from_home_confirmation', category: 'career_progression', requiresManagerApproval: true, turnaroundSlaHours: 48, validityDays: 180, sequence: 46, icon: 'laptop' },
    { xmlid: 'hrdocs.letter_relocation_support', code: 'RELOCATION', name: 'Relocation Support Letter', letterKind: 'relocation_support', category: 'career_progression', requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 120, sequence: 47, icon: 'truck' },
    { xmlid: 'hrdocs.letter_training_sponsorship', code: 'TRAINING_SPONS', name: 'Training Sponsorship Letter', letterKind: 'training_sponsorship', category: 'training_development', requiresManagerApproval: true, requiresHrApproval: true, turnaroundSlaHours: 72, sequence: 48, icon: 'graduation-cap' },
    { xmlid: 'hrdocs.letter_education_sponsorship', code: 'EDU_SPONS', name: 'Education Sponsorship Letter', letterKind: 'education_sponsorship', category: 'training_development', requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 120, sequence: 49, icon: 'book-open' },

    // ─── Discipline ──────────────────────────────────────────────
    { xmlid: 'hrdocs.letter_warning_verbal', code: 'WARN_VERBAL', name: 'Verbal Warning (Documented)', letterKind: 'warning_letter_verbal', category: 'discipline', isHrOnly: true, isSelfService: false, isConfidential: true, requiresHrApproval: true, turnaroundSlaHours: 72, sequence: 60, icon: 'alert-triangle' },
    { xmlid: 'hrdocs.letter_warning_written', code: 'WARN_WRITTEN', name: 'Written Warning', letterKind: 'warning_letter_written', category: 'discipline', isHrOnly: true, isSelfService: false, isConfidential: true, requiresHrApproval: true, requiresLegalReview: true, turnaroundSlaHours: 72, sequence: 61, icon: 'alert-octagon' },
    { xmlid: 'hrdocs.letter_improvement_notice', code: 'IMPROV_NOTICE', name: 'Improvement Notice / PIP', letterKind: 'improvement_notice', category: 'discipline', isHrOnly: true, isConfidential: true, requiresHrApproval: true, requiresLegalReview: true, turnaroundSlaHours: 72, sequence: 62, icon: 'chart-line' },
    { xmlid: 'hrdocs.letter_termination_notice', code: 'TERM_NOTICE', name: 'Termination Notice', letterKind: 'termination_notice', category: 'separation', isHrOnly: true, isConfidential: true, requiresHrApproval: true, requiresLegalReview: true, requiresDirectorApproval: true, turnaroundSlaHours: 120, sequence: 63, icon: 'log-out' },
    { xmlid: 'hrdocs.letter_redundancy_notice', code: 'REDUND_NOTICE', name: 'Redundancy Notice', letterKind: 'redundancy_notice', category: 'separation', isHrOnly: true, isConfidential: true, requiresHrApproval: true, requiresLegalReview: true, requiresDirectorApproval: true, turnaroundSlaHours: 120, sequence: 64, icon: 'trending-down' },

    // ─── Separation + leave ──────────────────────────────────────
    { xmlid: 'hrdocs.letter_relieving_letter', code: 'RELIEVING', name: 'Relieving Letter', letterKind: 'relieving_letter', category: 'separation', requiresHrApproval: true, turnaroundSlaHours: 168, validityDays: 3650, sequence: 70, icon: 'send' },
    { xmlid: 'hrdocs.letter_clearance', code: 'CLEARANCE', name: 'Final Clearance Letter', letterKind: 'clearance_letter', category: 'separation', requiresHrApproval: true, turnaroundSlaHours: 168, sequence: 71, icon: 'check-square' },
    { xmlid: 'hrdocs.letter_retirement_notice', code: 'RETIREMENT_NOTICE', name: 'Retirement Notice', letterKind: 'retirement_notice', category: 'separation', requiresHrApproval: true, requiresDirectorApproval: true, turnaroundSlaHours: 168, sequence: 72, icon: 'sunset' },
    { xmlid: 'hrdocs.letter_leave_confirmation', code: 'LEAVE_CONFIRM', name: 'Leave Confirmation Letter', letterKind: 'leave_confirmation', category: 'benefits', autoIssueOnRequest: true, turnaroundSlaHours: 24, sequence: 73, icon: 'calendar-check' },
    { xmlid: 'hrdocs.letter_leave_denial', code: 'LEAVE_DENIAL', name: 'Leave Denial Letter', letterKind: 'leave_denial', category: 'benefits', requiresManagerApproval: true, turnaroundSlaHours: 48, sequence: 74, icon: 'calendar-x' },
    { xmlid: 'hrdocs.letter_return_from_leave', code: 'RETURN_FROM_LEAVE', name: 'Return-from-Leave Confirmation', letterKind: 'return_from_leave', category: 'benefits', autoIssueOnRequest: true, turnaroundSlaHours: 24, sequence: 75, icon: 'calendar-plus' },
    { xmlid: 'hrdocs.letter_dep_medical_ins', code: 'DEP_MED_INS', name: 'Dependent Medical Insurance Letter', letterKind: 'dependent_medical_insurance', category: 'benefits', requiresHrApproval: true, turnaroundSlaHours: 48, validityDays: 365, sequence: 76, icon: 'shield' },
  ],
}
