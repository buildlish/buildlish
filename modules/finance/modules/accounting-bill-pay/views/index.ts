/** Bill Pay views. */
type FM = Record<string, any>
const MOD = 'accounting-bill-pay'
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

const vendorBankFields: FM = {
  code: { type: 'string' }, partnerId: { type: 'many2one', reference: 'contacts' },
  partnerKind: { type: 'enum' }, label: { type: 'string' }, nickname: { type: 'string' },
  beneficiaryName: { type: 'string' }, accountNumber: { type: 'string' }, iban: { type: 'string' },
  swiftBic: { type: 'string' }, routingNumber: { type: 'string' },
  bankName: { type: 'string' }, bankCountryCode: { type: 'string' }, currencyCode: { type: 'string' },
  accountKind: { type: 'enum' }, walletAddress: { type: 'string' }, walletNetwork: { type: 'string' },
  verificationState: { type: 'enum' }, verifiedAt: { type: 'datetime', readonly: true },
  verifiedByUserId: { type: 'many2one', reference: 'users' },
  confidenceScore: { type: 'decimal', readonly: true },
  unverifiedMaxAmount: { type: 'decimal' }, perTxnLimit: { type: 'decimal' }, dailyLimit: { type: 'decimal' },
  isBlocked: { type: 'boolean' }, blockedReason: { type: 'string' },
  sanctionsScreenedAt: { type: 'datetime' }, sanctionsScreenResult: { type: 'enum' },
  isDefault: { type: 'boolean' }, isActive: { type: 'boolean' }, addedVia: { type: 'enum' },
  notes: { type: 'text' },
}

const paymentRunFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  runKind: { type: 'enum' },
  sourceBankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  sourceCurrencyCode: { type: 'string' }, paymentDate: { type: 'date' }, valueDate: { type: 'date' },
  paymentMethod: { type: 'enum' }, instructionsCount: { type: 'integer', readonly: true },
  totalAmount: { type: 'decimal', readonly: true }, payeeCount: { type: 'integer', readonly: true },
  state: { type: 'enum' }, initiatedByUserId: { type: 'many2one', reference: 'users' },
  initiatedAt: { type: 'datetime', readonly: true },
  approvalRunId: { type: 'many2one', reference: 'acc_approval_runs' },
  approvedAt: { type: 'datetime', readonly: true },
  dispatchedAt: { type: 'datetime', readonly: true },
  dispatchedByUserId: { type: 'many2one', reference: 'users' },
  settledAt: { type: 'datetime', readonly: true },
  selectionCriteria: { type: 'json' }, idempotencyKey: { type: 'string', readonly: true },
  notes: { type: 'text' },
}

const paymentInstructionFields: FM = {
  runId: { type: 'many2one', reference: 'acc_payment_runs' },
  sequence: { type: 'integer' }, endToEndId: { type: 'string' },
  partnerId: { type: 'many2one', reference: 'contacts' }, partnerName: { type: 'string' },
  destinationId: { type: 'many2one', reference: 'acc_vendor_bank_relationships' },
  iban: { type: 'string' }, accountNumber: { type: 'string' }, swiftBic: { type: 'string' },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' },
  fxRate: { type: 'decimal' }, sourceAmount: { type: 'decimal' }, sourceCurrencyCode: { type: 'string' },
  feeBornBy: { type: 'enum' }, chargeBearer: { type: 'enum' },
  remittanceInformation: { type: 'string' }, purposeCode: { type: 'string' },
  state: { type: 'enum' }, settledAt: { type: 'datetime', readonly: true },
  returnCode: { type: 'string' }, returnReason: { type: 'string' },
  isOnHold: { type: 'boolean' }, holdReason: { type: 'string' },
}

const bankFileFields: FM = {
  code: { type: 'string' }, runId: { type: 'many2one', reference: 'acc_payment_runs' },
  sourceBankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  fileFormat: { type: 'enum' }, formatVersion: { type: 'string' },
  instructionCount: { type: 'integer', readonly: true }, totalAmount: { type: 'decimal', readonly: true },
  currencyCode: { type: 'string' }, fileName: { type: 'string' }, fileSize: { type: 'integer' },
  messageId: { type: 'string' }, transmissionChannel: { type: 'enum' },
  transmittedAt: { type: 'datetime', readonly: true },
  state: { type: 'enum' }, bankAckId: { type: 'string' }, bankResponseAt: { type: 'datetime', readonly: true },
  bankResponseStatus: { type: 'enum' }, notes: { type: 'text' },
}

export const allBillPayViews = [
  ...auto('vendorbank', 'VendorBankRelationship', vendorBankFields, 'verificationState'),
  ...auto('paymentrun', 'PaymentRun', paymentRunFields, 'state'),
  ...auto('paymentinstruction', 'PaymentInstruction', paymentInstructionFields, 'state'),
  ...auto('bankfileexport', 'BankFileExport', bankFileFields, 'state'),
]

export { allBillPayViews as allViews }
