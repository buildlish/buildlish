type FM = Record<string, any>
const MOD = 'accounting-einvoicing'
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
      card: { header: f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const certFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  standard: { type: 'enum' }, phase: { type: 'enum' },
  countryCode: { type: 'string' }, companyId: { type: 'many2one', reference: 'companies' },
  issuerName: { type: 'string' }, subjectName: { type: 'string' },
  serialNumber: { type: 'string' }, fingerprintSha256: { type: 'string' },
  cryptographicStampId: { type: 'string' },
  issuedAt: { type: 'datetime' }, notBefore: { type: 'datetime' }, notAfter: { type: 'datetime' },
  renewalReminderAt: { type: 'datetime' }, state: { type: 'enum' },
  replacesCertificateId: { type: 'many2one', reference: 'acc_einvoice_certificates' },
  replacedByCertificateId: { type: 'many2one', reference: 'acc_einvoice_certificates' },
  apiEndpoint: { type: 'string' }, portalUrl: { type: 'string' }, notes: { type: 'text' },
}
const subFields: FM = {
  code: { type: 'string' }, invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  certificateId: { type: 'many2one', reference: 'acc_einvoice_certificates' },
  standard: { type: 'enum' }, documentType: { type: 'enum' },
  submissionUuid: { type: 'string' }, authorityClearanceId: { type: 'string' },
  authorityRegistrationNumber: { type: 'string' },
  previousInvoiceHash: { type: 'string' }, currentInvoiceHash: { type: 'string' }, counterValue: { type: 'integer' },
  qrImageUrl: { type: 'string' }, state: { type: 'enum' }, isCurrent: { type: 'boolean' },
  submittedAt: { type: 'datetime', readonly: true }, clearedAt: { type: 'datetime', readonly: true },
  rejectedAt: { type: 'datetime', readonly: true }, rejectionReason: { type: 'text' },
  retryCount: { type: 'integer', readonly: true }, nextRetryAt: { type: 'datetime' },
  submittedByUserId: { type: 'many2one', reference: 'users' },
}
const auditFields: FM = {
  submissionId: { type: 'many2one', reference: 'acc_einvoice_submissions' },
  invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  certificateId: { type: 'many2one', reference: 'acc_einvoice_certificates' },
  eventKind: { type: 'enum' }, occurredAt: { type: 'datetime' },
  httpStatus: { type: 'integer' }, durationMs: { type: 'integer' },
  errorCode: { type: 'string' }, errorMessage: { type: 'string' },
  actorUserId: { type: 'many2one', reference: 'users' }, actorKind: { type: 'enum' },
}

export const allEinvoicingViews = [
  ...auto('einvoicecertificate', 'EInvoiceCertificate', certFields, 'state'),
  ...auto('einvoicesubmission', 'EInvoiceSubmission', subFields, 'state'),
  ...auto('einvoiceauditlog', 'EInvoiceAuditLog', auditFields, 'eventKind'),
]
export { allEinvoicingViews as allViews }
