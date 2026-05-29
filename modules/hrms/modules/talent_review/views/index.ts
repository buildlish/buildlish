/**
 * hrms.talent_review views — 9-box grid (centerpiece kanban grouping
 * by boxCode), talent pools + members, succession plans with bench-
 * depth indicators, competency frameworks + per-employee assessments,
 * career paths.
 */
type FieldMap = Record<string, any>
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const buildHeader = (smartButtons?: SmartButton[], actions?: string[]) => {
  if (!smartButtons && !actions) return undefined
  const h: any = {}
  if (smartButtons) h.smartButtons = smartButtons
  if (actions) h.actions = actions
  return h
}

const auto = (
  id: string, model: string, cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.talent_review', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.talent_review', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.talent_review', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const cycleFields: FieldMap = {
  code:                          { type: 'string',   string: 'Code' },
  name:                          { type: 'string',   string: 'Name' },
  cycleType:                     { type: 'enum',     string: 'Type' },
  performanceCycleId:            { type: 'many2one', string: 'Perf cycle',     reference: 'hr_performance_cycles' },
  companyId:                     { type: 'many2one', string: 'Company',        reference: 'companies' },
  ownerEmployeeId:               { type: 'many2one', string: 'Owner',          reference: 'hr_employees' },
  scopeDescription:              { type: 'string',   string: 'Scope' },
  populationCount:               { type: 'integer',  string: 'Population' },
  reviewedCount:                 { type: 'integer',  string: 'Reviewed', readonly: true },
  boxGridSize:                   { type: 'enum',     string: 'Grid size' },
  hipoCriteria:                  { type: 'text',     string: 'HiPo criteria' },
  hipoTargetPercent:             { type: 'decimal',  string: 'HiPo target %' },
  calibrationStartDate:          { type: 'date',     string: 'Calibration start' },
  calibrationEndDate:            { type: 'date',     string: 'Calibration end' },
  publishDate:                   { type: 'date',     string: 'Publish' },
  talkbackDeadline:              { type: 'date',     string: 'Talkback deadline' },
  requireSkipLevelInput:         { type: 'boolean',  string: 'Skip-level input' },
  requireHrbpReview:             { type: 'boolean',  string: 'HRBP review' },
  shareBoxWithEmployee:          { type: 'boolean',  string: 'Share with employee' },
  state:                         { type: 'enum',     string: 'Status' },
  description:                   { type: 'text',     string: 'Description' },
}

const boxFields: FieldMap = {
  cycleId:                     { type: 'many2one', string: 'Cycle',           reference: 'hr_talent_review_cycles' },
  employeeId:                  { type: 'many2one', string: 'Employee',        reference: 'hr_employees' },
  managerEmployeeId:           { type: 'many2one', string: 'Manager',         reference: 'hr_employees' },
  skipManagerId:               { type: 'many2one', string: 'Skip',            reference: 'hr_employees' },
  hrBusinessPartnerId:         { type: 'many2one', string: 'HRBP',            reference: 'hr_employees' },
  departmentId:                { type: 'many2one', string: 'Department',      reference: 'hr_departments' },
  jobPositionId:               { type: 'many2one', string: 'Position',        reference: 'hr_job_positions' },
  appraisalId:                 { type: 'many2one', string: 'Appraisal',       reference: 'hr_appraisals' },
  performanceAxis:             { type: 'enum',     string: 'Performance' },
  performanceScore:            { type: 'decimal',  string: 'Perf score' },
  potentialAxis:               { type: 'enum',     string: 'Potential' },
  potentialScore:              { type: 'decimal',  string: 'Pot. score' },
  boxCode:                     { type: 'string',   string: 'Box code' },
  boxLabel:                    { type: 'string',   string: 'Box' },
  isHipo:                      { type: 'boolean',  string: 'HiPo' },
  isLeadershipReady:           { type: 'boolean',  string: 'Leadership ready' },
  isCriticalSkillHolder:       { type: 'boolean',  string: 'Critical skill' },
  isFlightRisk:                { type: 'boolean',  string: 'Flight risk' },
  isPipCandidate:              { type: 'boolean',  string: 'PIP candidate' },
  managerInitialPerformance:   { type: 'enum',     string: 'Mgr initial perf' },
  managerInitialPotential:     { type: 'enum',     string: 'Mgr initial pot.' },
  calibrationDelta:            { type: 'string',   string: 'Calibration Δ' },
  calibrationNote:             { type: 'text',     string: 'Calibration note' },
  learningAgility:             { type: 'integer',  string: 'Learning agility' },
  strategicThinking:           { type: 'integer',  string: 'Strategic thinking' },
  leadershipAbility:           { type: 'integer',  string: 'Leadership' },
  executionStrength:           { type: 'integer',  string: 'Execution' },
  selfAwareness:               { type: 'integer',  string: 'Self-awareness' },
  aspirationTrack:             { type: 'enum',     string: 'Aspiration track' },
  readinessLevel:              { type: 'enum',     string: 'Readiness' },
  recommendedDevelopmentAreas: { type: 'text',     string: 'Dev areas' },
  recommendedActions:          { type: 'text',     string: 'Recommended actions' },
  riskFactors:                 { type: 'text',     string: 'Risks' },
  sharedWithEmployeeAt:        { type: 'datetime', string: 'Shared at', readonly: true },
  employeeAckAt:               { type: 'datetime', string: 'Acknowledged at', readonly: true },
  employeeReaction:            { type: 'text',     string: 'Employee reaction' },
  state:                       { type: 'enum',     string: 'Status' },
}

const poolFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  name:                       { type: 'string',   string: 'Name' },
  poolKind:                   { type: 'enum',     string: 'Kind' },
  sponsorEmployeeId:          { type: 'many2one', string: 'Sponsor',      reference: 'hr_employees' },
  programOwnerId:             { type: 'many2one', string: 'Owner',        reference: 'hr_employees' },
  companyId:                  { type: 'many2one', string: 'Company',      reference: 'companies' },
  departmentId:               { type: 'many2one', string: 'Department',   reference: 'hr_departments' },
  eligibilityRule:            { type: 'text',     string: 'Eligibility' },
  targetSize:                 { type: 'integer',  string: 'Target size' },
  currentSize:                { type: 'integer',  string: 'Current size', readonly: true },
  developmentBudget:          { type: 'decimal',  string: 'Budget' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  requiredLearningPathId:     { type: 'many2one', string: 'Learning path',reference: 'hr_learning_paths' },
  coachingProvided:           { type: 'boolean',  string: 'Coaching' },
  mentoringProvided:          { type: 'boolean',  string: 'Mentoring' },
  rotationsExpected:          { type: 'boolean',  string: 'Rotations' },
  icon:                       { type: 'string',   string: 'Icon' },
  color:                      { type: 'color',    string: 'Color' },
  isActive:                   { type: 'boolean',  string: 'Active' },
  visibleToManagers:          { type: 'boolean',  string: 'Visible to mgrs' },
  visibleToMembers:           { type: 'boolean',  string: 'Visible to members' },
  sequence:                   { type: 'integer',  string: 'Sequence' },
  description:                { type: 'text',     string: 'Description' },
}

const memberFields: FieldMap = {
  poolId:                       { type: 'many2one', string: 'Pool',         reference: 'hr_talent_pools' },
  employeeId:                   { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  cycleId:                      { type: 'many2one', string: 'Cycle',        reference: 'hr_talent_review_cycles' },
  sourceBoxId:                  { type: 'many2one', string: 'Source box',   reference: 'hr_talent_review_boxes' },
  nominatedByEmployeeId:        { type: 'many2one', string: 'Nominated by', reference: 'hr_employees' },
  addedDate:                    { type: 'date',     string: 'Added' },
  expectedDuration:             { type: 'enum',     string: 'Duration' },
  expectedExitDate:             { type: 'date',     string: 'Expected exit' },
  readinessLevel:               { type: 'enum',     string: 'Readiness' },
  successorForJobPositionId:    { type: 'many2one', string: 'Successor for', reference: 'hr_job_positions' },
  successorForEmployeeId:       { type: 'many2one', string: 'Successor of',  reference: 'hr_employees' },
  successorSequence:            { type: 'integer',  string: 'Successor #' },
  developmentPlan:              { type: 'text',     string: 'Dev plan' },
  developmentBudgetAllocated:   { type: 'decimal',  string: 'Budget allocated' },
  coachAssignedEmployeeId:      { type: 'many2one', string: 'Coach',         reference: 'hr_employees' },
  mentorAssignedEmployeeId:     { type: 'many2one', string: 'Mentor',        reference: 'hr_employees' },
  progressNotes:                { type: 'text',     string: 'Progress notes' },
  lastProgressReviewDate:       { type: 'date',     string: 'Last review' },
  flightRiskLevel:              { type: 'enum',     string: 'Flight risk' },
  isAwareOfMembership:          { type: 'boolean',  string: 'Aware?' },
  informedAt:                   { type: 'datetime', string: 'Informed at' },
  graduatedToRoleId:            { type: 'many2one', string: 'Graduated to',  reference: 'hr_job_positions' },
  graduatedAt:                  { type: 'datetime', string: 'Graduated at',  readonly: true },
  exitReason:                   { type: 'enum',     string: 'Exit reason' },
  state:                        { type: 'enum',     string: 'Status' },
}

const successionFields: FieldMap = {
  code:                                  { type: 'string',   string: 'Code' },
  name:                                  { type: 'string',   string: 'Name' },
  jobPositionId:                         { type: 'many2one', string: 'Position',         reference: 'hr_job_positions' },
  incumbentEmployeeId:                   { type: 'many2one', string: 'Incumbent',        reference: 'hr_employees' },
  departmentId:                          { type: 'many2one', string: 'Department',       reference: 'hr_departments' },
  companyId:                             { type: 'many2one', string: 'Company',          reference: 'companies' },
  payGradeId:                            { type: 'many2one', string: 'Grade',            reference: 'hr_pay_grades' },
  isCriticalRole:                        { type: 'boolean',  string: 'Critical role' },
  criticalityRationale:                  { type: 'text',     string: 'Criticality rationale' },
  impactIfVacant:                        { type: 'enum',     string: 'Impact if vacant' },
  timeToHireExternalMonths:              { type: 'integer',  string: 'External hire (m)' },
  incumbentRiskOfDeparture:              { type: 'enum',     string: 'Incumbent risk' },
  incumbentPlannedExitDate:              { type: 'date',     string: 'Planned exit' },
  totalSuccessors:                       { type: 'integer',  string: 'Successors',       readonly: true },
  readyNowCount:                         { type: 'integer',  string: 'Ready now',        readonly: true },
  ready1YearCount:                       { type: 'integer',  string: 'Ready 1yr',        readonly: true },
  ready23YearsCount:                     { type: 'integer',  string: 'Ready 2-3yr',      readonly: true },
  benchHealth:                           { type: 'enum',     string: 'Bench health' },
  externalCandidatePoolDescription:      { type: 'text',     string: 'External pool' },
  emergencyInterimSuccessorEmployeeId:   { type: 'many2one', string: 'Interim',          reference: 'hr_employees' },
  emergencyPlan:                         { type: 'text',     string: 'Emergency plan' },
  keyRetentionLevers:                    { type: 'text',     string: 'Retention levers' },
  incumbentDevelopmentPlanInPlace:       { type: 'boolean',  string: 'Incumbent plan?' },
  lastReviewedDate:                      { type: 'date',     string: 'Last reviewed' },
  nextReviewDate:                        { type: 'date',     string: 'Next review' },
  reviewerEmployeeId:                    { type: 'many2one', string: 'Reviewer',         reference: 'hr_employees' },
  cycleId:                               { type: 'many2one', string: 'Cycle',            reference: 'hr_talent_review_cycles' },
  state:                                 { type: 'enum',     string: 'Status' },
  privateNotes:                          { type: 'text',     string: 'Private notes' },
}

const competencyFields: FieldMap = {
  code:                    { type: 'string',  string: 'Code' },
  name:                    { type: 'string',  string: 'Name' },
  frameworkKind:           { type: 'enum',    string: 'Kind' },
  category:                { type: 'enum',    string: 'Category' },
  numberOfLevels:          { type: 'integer', string: 'Levels' },
  weightInAppraisal:       { type: 'decimal', string: 'Appraisal weight' },
  isCorporate:             { type: 'boolean', string: 'Corporate' },
  appliesToAllRoles:       { type: 'boolean', string: 'All roles' },
  appliesToManagersOnly:   { type: 'boolean', string: 'Managers only' },
  observableBehaviours:    { type: 'text',    string: 'Observable behaviours' },
  derailers:               { type: 'text',    string: 'Derailers' },
  icon:                    { type: 'string',  string: 'Icon' },
  color:                   { type: 'color',   string: 'Color' },
  sequence:                { type: 'integer', string: 'Sequence' },
  isActive:                { type: 'boolean', string: 'Active' },
  version:                 { type: 'integer', string: 'Version' },
  description:             { type: 'text',    string: 'Description' },
}

const empCompetencyFields: FieldMap = {
  employeeId:                    { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  competencyId:                  { type: 'many2one', string: 'Competency',       reference: 'hr_competency_frameworks' },
  jobPositionId:                 { type: 'many2one', string: 'Position',         reference: 'hr_job_positions' },
  cycleId:                       { type: 'many2one', string: 'Cycle',            reference: 'hr_talent_review_cycles' },
  appraisalId:                   { type: 'many2one', string: 'Appraisal',        reference: 'hr_appraisals' },
  expectedLevel:                 { type: 'integer',  string: 'Expected' },
  selfAssessedLevel:             { type: 'integer',  string: 'Self' },
  managerAssessedLevel:          { type: 'integer',  string: 'Manager' },
  peerAssessedLevel:             { type: 'integer',  string: 'Peer' },
  finalLevel:                    { type: 'integer',  string: 'Final' },
  finalScore:                    { type: 'decimal',  string: 'Score' },
  gapLevels:                     { type: 'integer',  string: 'Gap',              readonly: true },
  isMet:                         { type: 'boolean',  string: 'Met?',             readonly: true },
  isStrength:                    { type: 'boolean',  string: 'Strength?',        readonly: true },
  isDevelopmentArea:             { type: 'boolean',  string: 'Dev area?',        readonly: true },
  evidence:                      { type: 'text',     string: 'Evidence' },
  verifiedByAppraisal:           { type: 'boolean',  string: 'Appraisal verified' },
  verifiedByCourse:              { type: 'boolean',  string: 'Course verified' },
  verifiedByCertification:       { type: 'boolean',  string: 'Cert verified' },
  verifiedByPeerReview:          { type: 'boolean',  string: 'Peer verified' },
  verifiedByCustomerFeedback:    { type: 'boolean',  string: 'Customer verified' },
  lastAssessedAt:                { type: 'datetime', string: 'Last assessed' },
  nextAssessmentDueDate:         { type: 'date',     string: 'Next due' },
  developmentPlanId:             { type: 'many2one', string: 'Dev plan',         reference: 'hr_development_goals' },
  state:                         { type: 'enum',     string: 'Status' },
}

const careerPathFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  name:                       { type: 'string',   string: 'Name' },
  track:                      { type: 'enum',     string: 'Track' },
  jobFamily:                  { type: 'string',   string: 'Job family' },
  departmentId:               { type: 'many2one', string: 'Department',    reference: 'hr_departments' },
  companyId:                  { type: 'many2one', string: 'Company',       reference: 'companies' },
  totalSteps:                 { type: 'integer',  string: 'Steps' },
  estimatedTotalYears:        { type: 'decimal',  string: 'Years' },
  entryJobPositionId:         { type: 'many2one', string: 'Entry role',    reference: 'hr_job_positions' },
  terminalJobPositionId:      { type: 'many2one', string: 'Terminal role', reference: 'hr_job_positions' },
  typicalRotationsExpected:   { type: 'integer',  string: 'Rotations' },
  typicalProjectsExpected:    { type: 'integer',  string: 'Projects' },
  visualisationUrl:           { type: 'string',   string: 'Visualisation' },
  icon:                       { type: 'string',   string: 'Icon' },
  color:                      { type: 'color',    string: 'Color' },
  isActive:                   { type: 'boolean',  string: 'Active' },
  sequence:                   { type: 'integer',  string: 'Sequence' },
  version:                    { type: 'integer',  string: 'Version' },
  description:                { type: 'text',     string: 'Description' },
}

export const allHrmsTalentReviewViews = [
  ...auto('hrtrc', 'TalentReviewCycle', cycleFields, {
    orderBy: ['-calibrationStartDate'],
    filters: [
      { id: 'open',       name: 'Open',          domain: [['state', 'in', ['data_collection', 'in_calibration']]] },
      { id: 'published',  name: 'Published',     domain: [['state', '=', 'published']] },
    ],
    actions: ['talent_review_cycle_open', 'talent_review_cycle_publish'],
    smartButtons: [
      { label: 'Placements', icon: 'grid',  model: 'hr_talent_review_boxes', domain: [['cycleId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'cycleType', 'populationCount', 'reviewedCount', 'calibrationEndDate'], header: 'name', subtitle: 'cycleType' },
  }),
  ...auto('hrtrb', 'TalentReviewBox', boxFields, {
    orderBy: ['cycleId', 'boxCode'],
    filters: [
      { id: 'hipo',          name: 'HiPo',              domain: [['isHipo', '=', true]] },
      { id: 'leadership',    name: 'Leadership ready',  domain: [['isLeadershipReady', '=', true]] },
      { id: 'critical_skill',name: 'Critical skill',    domain: [['isCriticalSkillHolder', '=', true]] },
      { id: 'flight_risk',   name: 'Flight risk',       domain: [['isFlightRisk', '=', true]] },
      { id: 'pip',           name: 'PIP candidates',    domain: [['isPipCandidate', '=', true]] },
      { id: 'team',          name: 'My team',           domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'ready_now',     name: 'Ready now',         domain: [['readinessLevel', '=', 'ready_now']] },
    ],
    actions: ['talent_review_box_submit', 'talent_review_box_calibrate', 'talent_review_box_share_with_employee'],
    smartButtons: [
      { label: 'Appraisal',   icon: 'clipboard-check', model: 'hr_appraisals', domain: [['id', '=', '{appraisalId}']] },
      { label: 'Career conv', icon: 'compass',         model: 'hr_career_conversations', domain: [['employeeId', '=', '{employeeId}']] },
    ],
    kanban: { groupBy: 'boxCode', cardFields: ['employeeId', 'jobPositionId', 'performanceAxis', 'potentialAxis', 'readinessLevel'], header: 'employeeId', subtitle: 'jobPositionId' },
    formLayout: {
      header: [{ columns: 5, fields: ['employeeId', 'cycleId', 'boxLabel', 'readinessLevel', 'state'] }],
      tabs: [
        { name: '9-box',     groups: [
          { columns: 4, fields: ['performanceAxis', 'performanceScore', 'potentialAxis', 'potentialScore'] },
          { columns: 4, fields: ['isHipo', 'isLeadershipReady', 'isCriticalSkillHolder', 'isFlightRisk'] },
          { columns: 3, fields: ['boxCode', 'boxLabel', 'isPipCandidate'] },
        ]},
        { name: 'Calibration', groups: [
          { columns: 3, fields: ['managerInitialPerformance', 'managerInitialPotential', 'calibrationDelta'] },
          { columns: 1, fields: ['calibrationNote'] },
        ]},
        { name: 'Potential signals', groups: [
          { columns: 5, fields: ['learningAgility', 'strategicThinking', 'leadershipAbility', 'executionStrength', 'selfAwareness'] },
        ]},
        { name: 'Aspiration', groups: [
          { columns: 2, fields: ['aspirationTrack', 'readinessLevel'] },
          { columns: 1, fields: ['recommendedDevelopmentAreas'] },
          { columns: 1, fields: ['recommendedActions'] },
          { columns: 1, fields: ['riskFactors'] },
        ]},
        { name: 'Sharing',    groups: [
          { columns: 3, fields: ['sharedWithEmployeeAt', 'employeeAckAt', 'state'] },
          { columns: 1, fields: ['employeeReaction'] },
        ]},
      ],
    },
  }),
  ...auto('hrtp', 'TalentPool', poolFields, {
    orderBy: ['poolKind', 'sequence'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
      { id: 'hipo',   name: 'HiPo',   domain: [['poolKind', '=', 'hipo']] },
    ],
    smartButtons: [
      { label: 'Members', icon: 'users', model: 'hr_talent_pool_members', domain: [['poolId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'poolKind', cardFields: ['name', 'currentSize', 'targetSize', 'sponsorEmployeeId'], header: 'name', subtitle: 'poolKind' },
  }),
  ...auto('hrtpm', 'TalentPoolMember', memberFields, {
    orderBy: ['poolId', 'employeeId'],
    filters: [
      { id: 'active',     name: 'Active',     domain: [['state', '=', 'active']] },
      { id: 'ready_now',  name: 'Ready now',  domain: [['readinessLevel', '=', 'ready_now']] },
      { id: 'graduated',  name: 'Graduated',  domain: [['state', '=', 'graduated']] },
      { id: 'high_risk',  name: 'High risk',  domain: [['flightRiskLevel', 'in', ['high', 'imminent']]] },
    ],
    actions: ['talent_pool_member_mark_graduated'],
  }),
  ...auto('hrsp', 'SuccessionPlan', successionFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'critical',    name: 'Critical',         domain: [['isCriticalRole', '=', true]] },
      { id: 'no_bench',    name: 'No bench',         domain: [['benchHealth', '=', 'no_bench']] },
      { id: 'thin_bench',  name: 'Thin bench',       domain: [['benchHealth', 'in', ['thin', 'critical_gap']]] },
      { id: 'high_risk',   name: 'Incumbent at risk',domain: [['incumbentRiskOfDeparture', 'in', ['high', 'imminent', 'planned_exit']]] },
      { id: 'overdue',     name: 'Review overdue',   domain: [['nextReviewDate', '<', '{today}']] },
    ],
    actions: ['succession_plan_mark_reviewed'],
    kanban: { groupBy: 'benchHealth', cardFields: ['jobPositionId', 'incumbentEmployeeId', 'totalSuccessors', 'readyNowCount', 'incumbentRiskOfDeparture'], header: 'jobPositionId', subtitle: 'incumbentEmployeeId' },
  }),
  ...auto('hrcf', 'CompetencyFramework', competencyFields, {
    orderBy: ['frameworkKind', 'sequence'],
    filters: [
      { id: 'active',     name: 'Active',     domain: [['isActive', '=', true]] },
      { id: 'corporate',  name: 'Corporate',  domain: [['isCorporate', '=', true]] },
      { id: 'managers',   name: 'For managers', domain: [['appliesToManagersOnly', '=', true]] },
    ],
  }),
  ...auto('hrec', 'EmployeeCompetency', empCompetencyFields, {
    orderBy: ['employeeId', 'competencyId'],
    filters: [
      { id: 'mine',         name: 'Mine',           domain: [['employeeId', '=', '{me}']] },
      { id: 'gap',          name: 'Has gap',        domain: [['isMet', '=', false]] },
      { id: 'strengths',    name: 'Strengths',      domain: [['isStrength', '=', true]] },
      { id: 'dev_areas',    name: 'Dev areas',      domain: [['isDevelopmentArea', '=', true]] },
      { id: 'unverified',   name: 'Unverified',     domain: [['verifiedByAppraisal', '=', false], ['verifiedByCourse', '=', false], ['verifiedByCertification', '=', false]] },
    ],
    actions: ['employee_competency_mark_calibrated'],
  }),
  ...auto('hrcp', 'CareerPath', careerPathFields, {
    orderBy: ['track', 'sequence'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
  }),
]

export { allHrmsTalentReviewViews as allViews }
