/**
 * hrms.learning views — courses (kanban + multi-tab form), enrollments
 * (the centerpiece learner inbox), records, learning paths,
 * certifications and the per-employee certification ledger.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.learning', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.learning', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.learning', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const categoryFields: FieldMap = {
  code:        { type: 'string',   string: 'Code' },
  name:        { type: 'string',   string: 'Name' },
  parentId:    { type: 'many2one', string: 'Parent', reference: 'hr_course_categories' },
  icon:        { type: 'string',   string: 'Icon' },
  color:       { type: 'color',    string: 'Color' },
  sequence:    { type: 'integer',  string: 'Sequence' },
  isActive:    { type: 'boolean',  string: 'Active' },
  description: { type: 'text',     string: 'Description' },
}

const courseFields: FieldMap = {
  code:                     { type: 'string',   string: 'Code' },
  name:                     { type: 'string',   string: 'Title' },
  summary:                  { type: 'string',   string: 'Summary' },
  categoryId:               { type: 'many2one', string: 'Category',    reference: 'hr_course_categories' },
  instructorEmployeeId:     { type: 'many2one', string: 'Instructor',  reference: 'hr_employees' },
  ownerEmployeeId:          { type: 'many2one', string: 'Owner',       reference: 'hr_employees' },
  deliveryMode:             { type: 'enum',     string: 'Delivery' },
  sourceType:               { type: 'enum',     string: 'Source' },
  externalUrl:              { type: 'string',   string: 'External URL' },
  externalVendor:           { type: 'string',   string: 'Vendor' },
  difficultyLevel:          { type: 'enum',     string: 'Difficulty' },
  estimatedHours:           { type: 'decimal',  string: 'Hours' },
  language:                 { type: 'string',   string: 'Language' },
  isMandatory:              { type: 'boolean',  string: 'Mandatory' },
  isComplianceTraining:     { type: 'boolean',  string: 'Compliance' },
  isPipDefault:             { type: 'boolean',  string: 'PIP default' },
  isOnboardingDefault:      { type: 'boolean',  string: 'Onboarding default' },
  refresherIntervalMonths:  { type: 'integer',  string: 'Refresher months' },
  requiresAssessment:       { type: 'boolean',  string: 'Assessment' },
  passingScore:             { type: 'decimal',  string: 'Passing score' },
  maxAttempts:              { type: 'integer',  string: 'Max attempts' },
  awardsCertificationId:    { type: 'many2one', string: 'Awards cert', reference: 'hr_certifications' },
  skillOutcomes:            { type: 'tags',     string: 'Skill outcomes' },
  competencyTags:           { type: 'tags',     string: 'Competencies' },
  costPerSeat:              { type: 'decimal',  string: 'Cost / seat' },
  currencyCode:             { type: 'string',   string: 'Currency' },
  enrollmentCount:          { type: 'integer',  string: 'Enrollments', readonly: true },
  completionCount:          { type: 'integer',  string: 'Completions', readonly: true },
  avgRating:                { type: 'decimal',  string: 'Avg rating',  readonly: true },
  publishedAt:              { type: 'datetime', string: 'Published at' },
  retiresAt:                { type: 'datetime', string: 'Retires at' },
  coverImageUrl:            { type: 'image',    string: 'Cover' },
  trailerVideoUrl:          { type: 'string',   string: 'Trailer' },
  targetAudience:           { type: 'text',     string: 'Audience' },
  eligibilityRule:          { type: 'text',     string: 'Eligibility rule' },
  description:              { type: 'text',     string: 'Description' },
  state:                    { type: 'enum',     string: 'Status' },
  isActive:                 { type: 'boolean',  string: 'Active' },
  tags:                     { type: 'tags',     string: 'Tags' },
}

const moduleFields: FieldMap = {
  courseId:        { type: 'many2one', string: 'Course',     reference: 'hr_courses' },
  code:            { type: 'string',   string: 'Code' },
  name:            { type: 'string',   string: 'Title' },
  sequence:        { type: 'integer',  string: 'Seq' },
  moduleKind:      { type: 'enum',     string: 'Kind' },
  contentUrl:      { type: 'string',   string: 'Content URL' },
  durationMinutes: { type: 'integer',  string: 'Minutes' },
  scormPackageUrl: { type: 'string',   string: 'SCORM URL' },
  isMandatory:     { type: 'boolean',  string: 'Mandatory' },
  passingScore:    { type: 'decimal',  string: 'Passing score' },
  maxAttempts:     { type: 'integer',  string: 'Max attempts' },
  contentBody:     { type: 'text',     string: 'Body' },
  instructorNotes: { type: 'text',     string: 'Instructor notes' },
  description:     { type: 'text',     string: 'Description' },
}

const pathFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Title' },
  pathType:              { type: 'enum',     string: 'Type' },
  targetJobPositionId:   { type: 'many2one', string: 'Target position', reference: 'hr_job_positions' },
  targetPayGradeId:      { type: 'many2one', string: 'Target grade',    reference: 'hr_pay_grades' },
  targetCertificationId: { type: 'many2one', string: 'Target cert',     reference: 'hr_certifications' },
  totalCourses:          { type: 'integer',  string: 'Courses' },
  estimatedHours:        { type: 'decimal',  string: 'Hours' },
  eligibilityRule:       { type: 'text',     string: 'Eligibility rule' },
  publishedAt:           { type: 'datetime', string: 'Published at' },
  isActive:              { type: 'boolean',  string: 'Active' },
  coverImageUrl:         { type: 'image',    string: 'Cover' },
  description:           { type: 'text',     string: 'Description' },
  tags:                  { type: 'tags',     string: 'Tags' },
}

const enrollmentFields: FieldMap = {
  courseId:               { type: 'many2one', string: 'Course',         reference: 'hr_courses' },
  employeeId:             { type: 'many2one', string: 'Employee',       reference: 'hr_employees' },
  learningPathId:         { type: 'many2one', string: 'Path',           reference: 'hr_learning_paths' },
  assignedByEmployeeId:   { type: 'many2one', string: 'Assigned by',    reference: 'hr_employees' },
  enrollmentSource:       { type: 'enum',     string: 'Source' },
  mandatory:              { type: 'boolean',  string: 'Mandatory' },
  enrolledAt:             { type: 'datetime', string: 'Enrolled at',    readonly: true },
  startedAt:              { type: 'datetime', string: 'Started at',     readonly: true },
  dueDate:                { type: 'date',     string: 'Due' },
  completedAt:            { type: 'datetime', string: 'Completed at',   readonly: true },
  cancelledAt:            { type: 'datetime', string: 'Cancelled at',   readonly: true },
  progressPercent:        { type: 'decimal',  string: 'Progress %',     readonly: true },
  attemptCount:           { type: 'integer',  string: 'Attempts',       readonly: true },
  bestScore:              { type: 'decimal',  string: 'Best score',     readonly: true },
  lastScore:              { type: 'decimal',  string: 'Last score',     readonly: true },
  timeSpentMinutes:       { type: 'integer',  string: 'Time spent',     readonly: true },
  seatCost:               { type: 'decimal',  string: 'Seat cost' },
  currencyCode:           { type: 'string',   string: 'Currency' },
  budgetCostCenter:       { type: 'string',   string: 'Cost center' },
  reminderCount:          { type: 'integer',  string: 'Reminders',      readonly: true },
  lastReminderAt:         { type: 'datetime', string: 'Last reminder',  readonly: true },
  rating:                 { type: 'integer',  string: 'Rating' },
  feedback:               { type: 'text',     string: 'Feedback' },
  state:                  { type: 'enum',     string: 'Status' },
}

const recordFields: FieldMap = {
  enrollmentId:        { type: 'many2one', string: 'Enrollment', reference: 'hr_learning_enrollments' },
  courseId:            { type: 'many2one', string: 'Course',     reference: 'hr_courses' },
  employeeId:          { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  attemptNumber:       { type: 'integer',  string: 'Attempt' },
  startedAt:           { type: 'datetime', string: 'Started',    readonly: true },
  completedAt:         { type: 'datetime', string: 'Completed',  readonly: true },
  timeSpentMinutes:    { type: 'integer',  string: 'Time (min)' },
  score:               { type: 'decimal',  string: 'Score' },
  passingScore:        { type: 'decimal',  string: 'Passing score' },
  passed:              { type: 'boolean',  string: 'Passed' },
  certificateId:       { type: 'many2one', string: 'Certificate', reference: 'hr_employee_certifications' },
  certificateUrl:      { type: 'string',   string: 'Cert URL' },
  feedback:            { type: 'text',     string: 'Feedback' },
  instructorComments:  { type: 'text',     string: 'Instructor comments' },
  state:               { type: 'enum',     string: 'Status' },
}

const certFields: FieldMap = {
  code:                    { type: 'string',   string: 'Code' },
  name:                    { type: 'string',   string: 'Name' },
  certificationType:       { type: 'enum',     string: 'Type' },
  issuingBody:             { type: 'string',   string: 'Issuing body' },
  issuingCountry:          { type: 'string',   string: 'Country' },
  isRegulatory:            { type: 'boolean',  string: 'Regulatory' },
  expiryMonths:            { type: 'integer',  string: 'Expiry months' },
  requiresRenewal:         { type: 'boolean',  string: 'Renewal' },
  renewalReminderDays:     { type: 'integer',  string: 'Reminder days' },
  badgeImageUrl:           { type: 'image',    string: 'Badge' },
  verifyUrl:               { type: 'string',   string: 'Verify URL' },
  awardingCourseId:        { type: 'many2one', string: 'Awarding course', reference: 'hr_courses' },
  isActive:                { type: 'boolean',  string: 'Active' },
  description:             { type: 'text',     string: 'Description' },
}

const empCertFields: FieldMap = {
  employeeId:             { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  certificationId:        { type: 'many2one', string: 'Certification',reference: 'hr_certifications' },
  sourceEnrollmentId:     { type: 'many2one', string: 'Enrollment',   reference: 'hr_learning_enrollments' },
  credentialNumber:       { type: 'string',   string: 'Credential #' },
  grade:                  { type: 'string',   string: 'Grade' },
  score:                  { type: 'decimal',  string: 'Score' },
  issuedAt:               { type: 'date',     string: 'Issued' },
  expiresAt:              { type: 'date',     string: 'Expires' },
  renewedAt:              { type: 'date',     string: 'Renewed' },
  renewedFromId:          { type: 'many2one', string: 'Renewed from', reference: 'hr_employee_certifications' },
  certificateUrl:         { type: 'string',   string: 'Certificate URL' },
  badgeUrl:               { type: 'string',   string: 'Badge URL' },
  verifierUrl:            { type: 'string',   string: 'Verifier URL' },
  documentId:             { type: 'many2one', string: 'Document',     reference: 'hr_documents' },
  verificationState:      { type: 'enum',     string: 'Verification' },
  verifiedByEmployeeId:   { type: 'many2one', string: 'Verified by',  reference: 'hr_employees' },
  verifiedAt:             { type: 'datetime', string: 'Verified at',  readonly: true },
  reminderDays:           { type: 'integer',  string: 'Reminder days' },
  lastReminderAt:         { type: 'datetime', string: 'Last reminder',readonly: true },
  state:                  { type: 'enum',     string: 'Status' },
  notes:                  { type: 'text',     string: 'Notes' },
}

export const allHrmsLearningViews = [
  ...auto('hrlcat', 'CourseCategory', categoryFields, {
    orderBy: ['sequence', 'code'],
  }),
  ...auto('hrcrs', 'Course', courseFields, {
    orderBy: ['categoryId', 'code'],
    filters: [
      { id: 'published',  name: 'Published',   domain: [['state', '=', 'published']] },
      { id: 'mandatory',  name: 'Mandatory',   domain: [['isMandatory', '=', true]] },
      { id: 'compliance', name: 'Compliance',  domain: [['isComplianceTraining', '=', true]] },
      { id: 'self_paced', name: 'Self-paced',  domain: [['deliveryMode', '=', 'self_paced']] },
    ],
    smartButtons: [
      { label: 'Modules',     icon: 'list',     model: 'hr_course_modules',       domain: [['courseId', '=', '{id}']] },
      { label: 'Enrollments', icon: 'users',    model: 'hr_learning_enrollments', domain: [['courseId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'categoryId', cardFields: ['name', 'deliveryMode', 'difficultyLevel', 'estimatedHours', 'enrollmentCount'], header: 'name', subtitle: 'deliveryMode' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'categoryId', 'deliveryMode', 'state'] }],
      tabs: [
        { name: 'Overview',  groups: [
          { columns: 3, fields: ['summary', 'difficultyLevel', 'estimatedHours'] },
          { columns: 3, fields: ['language', 'instructorEmployeeId', 'ownerEmployeeId'] },
          { columns: 1, fields: ['description'] },
        ]},
        { name: 'Delivery',  groups: [
          { columns: 3, fields: ['deliveryMode', 'sourceType', 'externalVendor'] },
          { columns: 2, fields: ['externalUrl', 'trailerVideoUrl'] },
          { columns: 1, fields: ['coverImageUrl'] },
        ]},
        { name: 'Assessment',groups: [
          { columns: 3, fields: ['requiresAssessment', 'passingScore', 'maxAttempts'] },
          { columns: 1, fields: ['awardsCertificationId'] },
        ]},
        { name: 'Outcomes',  groups: [
          { columns: 1, fields: ['skillOutcomes'] },
          { columns: 1, fields: ['competencyTags'] },
        ]},
        { name: 'Policy',    groups: [
          { columns: 4, fields: ['isMandatory', 'isComplianceTraining', 'isOnboardingDefault', 'isPipDefault'] },
          { columns: 2, fields: ['refresherIntervalMonths', 'targetAudience'] },
          { columns: 1, fields: ['eligibilityRule'] },
        ]},
        { name: 'Finance',   groups: [
          { columns: 3, fields: ['costPerSeat', 'currencyCode', 'budgetGlAccount'] },
        ]},
      ],
    },
  }),
  ...auto('hrmod', 'CourseModule', moduleFields, {
    orderBy: ['courseId', 'sequence'],
  }),
  ...auto('hrlpath', 'LearningPath', pathFields, {
    orderBy: ['pathType', 'code'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
    kanban: { groupBy: 'pathType', cardFields: ['name', 'totalCourses', 'estimatedHours', 'targetJobPositionId'], header: 'name', subtitle: 'pathType' },
  }),
  ...auto('hrenr', 'LearningEnrollment', enrollmentFields, {
    orderBy: ['-enrolledAt'],
    filters: [
      { id: 'mine',     name: 'My learning', domain: [['employeeId', '=', '{me}']] },
      { id: 'team',     name: 'My team',     domain: [['assignedByEmployeeId', '=', '{me}']] },
      { id: 'enrolled', name: 'Enrolled',    domain: [['state', '=', 'enrolled']] },
      { id: 'in_progress', name: 'In progress', domain: [['state', '=', 'in_progress']] },
      { id: 'completed',name: 'Completed',   domain: [['state', 'in', ['completed', 'passed']]] },
      { id: 'overdue',  name: 'Overdue',     domain: [['dueDate', '<', '{today}'], ['state', 'not in', ['completed', 'passed']]] },
      { id: 'mandatory',name: 'Mandatory',   domain: [['mandatory', '=', true]] },
    ],
    actions: ['learning_enrollment_start', 'learning_enrollment_mark_completed'],
    smartButtons: [
      { label: 'Records', icon: 'history', model: 'hr_learning_records', domain: [['enrollmentId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['courseId', 'employeeId', 'progressPercent', 'dueDate', 'enrollmentSource'], header: 'courseId', subtitle: 'employeeId' },
  }),
  ...auto('hrrec', 'LearningRecord', recordFields, {
    orderBy: ['-completedAt'],
    filters: [
      { id: 'passed',  name: 'Passed', domain: [['state', '=', 'passed']] },
      { id: 'failed',  name: 'Failed', domain: [['state', '=', 'failed']] },
    ],
    actions: ['learning_record_mark_passed'],
  }),
  ...auto('hrcert', 'Certification', certFields, {
    orderBy: ['certificationType', 'code'],
    smartButtons: [
      { label: 'Holders', icon: 'users', model: 'hr_employee_certifications', domain: [['certificationId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'certificationType', cardFields: ['code', 'name', 'issuingBody', 'expiryMonths'], header: 'name', subtitle: 'issuingBody' },
  }),
  ...auto('hrempcert', 'EmployeeCertification', empCertFields, {
    orderBy: ['-issuedAt'],
    filters: [
      { id: 'mine',          name: 'Mine',          domain: [['employeeId', '=', '{me}']] },
      { id: 'expiring',      name: 'Expiring soon', domain: [['expiresAt', '<=', '{today_plus_90}'], ['state', '=', 'active']] },
      { id: 'expired',       name: 'Expired',       domain: [['state', '=', 'expired']] },
      { id: 'unverified',    name: 'Unverified',    domain: [['verificationState', '!=', 'verified']] },
    ],
    actions: ['employee_certification_mark_expired', 'employee_certification_verify'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'certificationId', 'issuedAt', 'expiresAt', 'verificationState'], header: 'employeeId', subtitle: 'certificationId' },
  }),
]

export { allHrmsLearningViews as allViews }
