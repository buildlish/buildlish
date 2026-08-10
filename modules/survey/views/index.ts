type FM = Record<string, any>
const MOD = 'survey'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.code ? 'code' : (f.title ? 'title' : (f.label ? 'label' : 'id')), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const surveyFields: FM = {
  code: { type: 'string' }, title: { type: 'string' }, description: { type: 'text' },
  intent: { type: 'enum' }, state: { type: 'enum' }, accessMode: { type: 'enum' },
  anonymousResponses: { type: 'boolean' }, requireAuthentication: { type: 'boolean' },
  isScored: { type: 'boolean' }, passingScore: { type: 'decimal' },
  defaultLocale: { type: 'string' }, publicSlug: { type: 'string' }, publicUrl: { type: 'string', readonly: true },
  opensAt: { type: 'datetime' }, closesAt: { type: 'datetime' },
  responsesCount: { type: 'integer', readonly: true }, completionRatePct: { type: 'decimal', readonly: true },
  npsScore: { type: 'decimal', readonly: true }, csatScore: { type: 'decimal', readonly: true },
  averageScore: { type: 'decimal', readonly: true },
  ownerUserId: { type: 'many2one', reference: 'users' }, tags: { type: 'tags' },
}
const pageFields: FM = {
  surveyId: { type: 'many2one', reference: 'survey_surveys' },
  sequence: { type: 'integer' }, title: { type: 'string' }, description: { type: 'text' }, isFinal: { type: 'boolean' },
}
const questionFields: FM = {
  label: { type: 'string' }, surveyId: { type: 'many2one', reference: 'survey_surveys' },
  pageId: { type: 'many2one', reference: 'survey_pages' }, sequence: { type: 'integer' },
  questionKind: { type: 'enum' }, helperText: { type: 'text' }, placeholder: { type: 'string' },
  isRequired: { type: 'boolean' }, isHidden: { type: 'boolean' }, isPiiSensitive: { type: 'boolean' },
  minValue: { type: 'decimal' }, maxValue: { type: 'decimal' },
  minLength: { type: 'integer' }, maxLength: { type: 'integer' },
  validationRegex: { type: 'string' }, scoringWeight: { type: 'decimal' },
}
const optionFields: FM = {
  label: { type: 'string' }, questionId: { type: 'many2one', reference: 'survey_questions' },
  sequence: { type: 'integer' }, value: { type: 'string' }, score: { type: 'decimal' },
  isCorrect: { type: 'boolean' }, isExclusive: { type: 'boolean' },
  nextPageId: { type: 'many2one', reference: 'survey_pages' },
}
const invitationFields: FM = {
  surveyId: { type: 'many2one', reference: 'survey_surveys' },
  contactId: { type: 'many2one', reference: 'contacts' },
  employeeId: { type: 'many2one', reference: 'hr_employees' },
  recipientEmail: { type: 'string' }, recipientName: { type: 'string' }, recipientPhone: { type: 'string' },
  recipientLocale: { type: 'string' }, channel: { type: 'enum' }, state: { type: 'enum' },
  sentAt: { type: 'datetime', readonly: true }, openedAt: { type: 'datetime', readonly: true },
  completedAt: { type: 'datetime', readonly: true }, expiresAt: { type: 'datetime' },
  reminderCount: { type: 'integer', readonly: true },
}
const responseFields: FM = {
  surveyId: { type: 'many2one', reference: 'survey_surveys' },
  invitationId: { type: 'many2one', reference: 'survey_invitations' },
  contactId: { type: 'many2one', reference: 'contacts' },
  employeeId: { type: 'many2one', reference: 'hr_employees' },
  respondentEmail: { type: 'string' }, respondentName: { type: 'string' },
  isAnonymous: { type: 'boolean' }, state: { type: 'enum' },
  startedAt: { type: 'datetime', readonly: true }, completedAt: { type: 'datetime', readonly: true },
  durationSeconds: { type: 'integer', readonly: true }, completionPct: { type: 'decimal', readonly: true },
  totalScore: { type: 'decimal', readonly: true }, passed: { type: 'boolean', readonly: true },
  npsRating: { type: 'integer' }, npsBucket: { type: 'enum' },
  csatRating: { type: 'integer' }, cesRating: { type: 'integer' },
  sentimentLabel: { type: 'enum', readonly: true }, deviceKind: { type: 'enum' },
  followUpRequired: { type: 'boolean' },
  followUpAssignedToUserId: { type: 'many2one', reference: 'users' },
  followUpNotes: { type: 'text' },
}
const answerFields: FM = {
  responseId: { type: 'many2one', reference: 'survey_responses' },
  questionId: { type: 'many2one', reference: 'survey_questions' },
  valueText: { type: 'text' }, valueNumber: { type: 'decimal' },
  valueDate: { type: 'date' }, valueDatetime: { type: 'datetime' },
  valueBoolean: { type: 'boolean' }, score: { type: 'decimal' },
  isCorrect: { type: 'boolean' }, skipped: { type: 'boolean' },
  answeredAt: { type: 'datetime' }, timeSpentSeconds: { type: 'integer' },
  fileUrl: { type: 'string' }, fileName: { type: 'string' },
}

export const allSurveyViews = [
  ...auto('surveysurvey', 'SurveySurvey', surveyFields, 'state'),
  ...auto('surveypage', 'SurveyPage', pageFields),
  ...auto('surveyquestion', 'SurveyQuestion', questionFields, 'questionKind'),
  ...auto('surveyquestionoption', 'SurveyQuestionOption', optionFields),
  ...auto('surveyinvitation', 'SurveyInvitation', invitationFields, 'state'),
  ...auto('surveyresponse', 'SurveyResponse', responseFields, 'state'),
  ...auto('surveyanswer', 'SurveyAnswer', answerFields),
]
export { allSurveyViews as allViews }
