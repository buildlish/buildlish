type FM = Record<string, any>
const MOD = 'esign'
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
      card: { header: f.code ? 'code' : (f.subject ? 'subject' : 'name'), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const templateFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  category: { type: 'enum' }, sourceDocumentId: { type: 'many2one', reference: 'documents_documents' },
  signingFlow: { type: 'enum' }, defaultExpiryDays: { type: 'integer' },
  defaultReminderCadence: { type: 'enum' }, defaultLocale: { type: 'string' },
  requireSignerAuthentication: { type: 'boolean' }, authenticationMethod: { type: 'enum' },
  requireDrawnSignature: { type: 'boolean' }, allowDelegation: { type: 'boolean' },
  requireWitness: { type: 'boolean' }, timesUsed: { type: 'integer', readonly: true },
  isActive: { type: 'boolean' },
}
const envelopeFields: FM = {
  code: { type: 'string' }, subject: { type: 'string' }, message: { type: 'text' },
  templateId: { type: 'many2one', reference: 'esign_templates' },
  sourceDocumentId: { type: 'many2one', reference: 'documents_documents' },
  signingFlow: { type: 'enum' }, state: { type: 'enum' },
  sentAt: { type: 'datetime', readonly: true }, completedAt: { type: 'datetime', readonly: true },
  expiresAt: { type: 'datetime' }, reminderCadence: { type: 'enum' },
  requireSignerAuthentication: { type: 'boolean' }, authenticationMethod: { type: 'enum' },
  senderUserId: { type: 'many2one', reference: 'users' }, senderEmail: { type: 'string' },
  contactId: { type: 'many2one', reference: 'contacts' }, employeeId: { type: 'many2one', reference: 'hr_employees' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  signersTotal: { type: 'integer', readonly: true }, signersCompleted: { type: 'integer', readonly: true },
  progressPct: { type: 'decimal', readonly: true }, locale: { type: 'string' },
  finalizedFileUrl: { type: 'string', readonly: true }, certificateFileUrl: { type: 'string', readonly: true },
  tags: { type: 'tags' },
}
const signerFields: FM = {
  envelopeId: { type: 'many2one', reference: 'esign_envelopes' },
  sequence: { type: 'integer' }, roleName: { type: 'string' }, role: { type: 'enum' },
  contactId: { type: 'many2one', reference: 'contacts' },
  employeeId: { type: 'many2one', reference: 'hr_employees' },
  name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' },
  state: { type: 'enum' }, authMethod: { type: 'enum' },
  invitedAt: { type: 'datetime', readonly: true }, signedAt: { type: 'datetime', readonly: true },
  declinedAt: { type: 'datetime', readonly: true }, declinedReason: { type: 'string', readonly: true },
  signatureMethod: { type: 'enum' }, consentToElectronicRecords: { type: 'boolean', readonly: true },
  ipAddress: { type: 'string', readonly: true },
  reminderSentCount: { type: 'integer', readonly: true }, lastReminderAt: { type: 'datetime', readonly: true },
}
const fieldFields: FM = {
  envelopeId: { type: 'many2one', reference: 'esign_envelopes' },
  signerId: { type: 'many2one', reference: 'esign_signers' },
  fieldKind: { type: 'enum' }, label: { type: 'string' }, placeholder: { type: 'string' },
  pageNumber: { type: 'integer' }, isRequired: { type: 'boolean' }, isReadOnly: { type: 'boolean' },
  anchorText: { type: 'string' }, defaultValue: { type: 'string' }, filledValue: { type: 'text' },
  filledAt: { type: 'datetime', readonly: true }, sequence: { type: 'integer' },
}
const eventFields: FM = {
  envelopeId: { type: 'many2one', reference: 'esign_envelopes' },
  signerId: { type: 'many2one', reference: 'esign_signers' },
  occurredAt: { type: 'datetime' }, eventKind: { type: 'enum' },
  description: { type: 'string' }, actorEmail: { type: 'string' }, actorName: { type: 'string' },
  ipAddress: { type: 'string' }, geolocationCity: { type: 'string' }, geolocationCountry: { type: 'string' },
  userAgent: { type: 'string' },
}
const reminderFields: FM = {
  envelopeId: { type: 'many2one', reference: 'esign_envelopes' },
  signerId: { type: 'many2one', reference: 'esign_signers' },
  scheduledAt: { type: 'datetime' }, sentAt: { type: 'datetime', readonly: true },
  channel: { type: 'enum' }, triggerKind: { type: 'enum' }, state: { type: 'enum' },
  subject: { type: 'string' }, body: { type: 'text' },
}
const certFields: FM = {
  certificateNumber: { type: 'string' },
  envelopeId: { type: 'many2one', reference: 'esign_envelopes' },
  generatedAt: { type: 'datetime', readonly: true },
  finalDocumentUrl: { type: 'string', readonly: true }, certificatePdfUrl: { type: 'string', readonly: true },
  signerCount: { type: 'integer', readonly: true }, eventCount: { type: 'integer', readonly: true },
  legalFramework: { type: 'enum' }, signatureAssuranceLevel: { type: 'enum' },
  retentionUntil: { type: 'date' }, isLockedForLegalHold: { type: 'boolean' },
  issuedByName: { type: 'string', readonly: true }, notes: { type: 'text' },
}

export const allEsignViews = [
  ...auto('esigntemplate', 'EsignTemplate', templateFields, 'category'),
  ...auto('esignenvelope', 'EsignEnvelope', envelopeFields, 'state'),
  ...auto('esignsigner', 'EsignSigner', signerFields, 'state'),
  ...auto('esignfield', 'EsignField', fieldFields),
  ...auto('esignsignatureevent', 'EsignSignatureEvent', eventFields, 'eventKind'),
  ...auto('esignreminder', 'EsignReminder', reminderFields, 'state'),
  ...auto('esigncertificate', 'EsignCertificate', certFields),
]
export { allEsignViews as allViews }
