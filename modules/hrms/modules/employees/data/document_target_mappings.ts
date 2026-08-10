/**
 * HR employees target mappings — extracted Document fields flow into
 * hr_employees columns without a passport-specific endpoint.
 *
 * Linking is via the DocumentAttachment.relatedRecordId — when an HR
 * admin attaches a passport scan to an employee row, the parsed
 * passport_number / expiry_date land directly on the employee.
 *
 * `onConflict: skip_if_set` protects manually-entered values: if HR
 * already filled in `nationalId` or `passportNumber`, the OCR result
 * won't overwrite. To force overwrites (e.g. for a renewal scan), set
 * `onConflict: 'overwrite'` on the mapping row in admin.
 */
export default {
  model: 'doc_target_mappings',
  noupdate: false,
  records: [
    {
      xmlid: 'employees.tm_passport_to_hr_employees',
      code: 'passport_to_hr_employees',
      name: 'Passport → hr_employees',
      description: 'Promotes a parsed passport scan into the linked employee record (passport number + expiry + nationality + birth date).',
      documentTypeId: 'ref:doc.type_passport',
      documentTypeCode: 'passport',
      targetModel: 'hr_employees',
      targetLabel: 'Employee',
      mode: 'update',
      trigger: 'on_extraction',
      linkStrategy: 'attachment',
      attachmentFilter: { relationKind: 'proof_of_identity', preferPrimary: true },
      columnMap: [
        { targetColumn: 'passportNumber', fieldKey: 'passport_number' },
        { targetColumn: 'passportExpiry', fieldKey: 'expiry_date',   transform: 'as_iso_date' },
        { targetColumn: 'nationality',    fieldKey: 'nationality' },
        { targetColumn: 'birthDate',      fieldKey: 'date_of_birth', transform: 'as_iso_date' },
      ],
      requireValidationPassed: true,
      requireConfidenceMin: '0.85',
      requireApproval: false,
      onConflict: 'skip_if_set',
      isActive: true,
      isSystem: true,
      sequence: 100,
      ownerModuleCode: 'employees',
    },
    {
      xmlid: 'employees.tm_national_id_to_hr_employees',
      code: 'national_id_to_hr_employees',
      name: 'National ID → hr_employees',
      description: 'Promotes a parsed national ID / Iqama / Emirates ID into the employee record.',
      documentTypeId: 'ref:doc.type_national_id',
      documentTypeCode: 'national_id',
      targetModel: 'hr_employees',
      targetLabel: 'Employee',
      mode: 'update',
      trigger: 'on_extraction',
      linkStrategy: 'attachment',
      attachmentFilter: { relationKind: 'proof_of_identity', preferPrimary: true },
      columnMap: [
        { targetColumn: 'nationalId',  fieldKey: 'id_number' },
        { targetColumn: 'nationality', fieldKey: 'nationality' },
        { targetColumn: 'birthDate',   fieldKey: 'date_of_birth', transform: 'as_iso_date' },
      ],
      requireValidationPassed: true,
      requireConfidenceMin: '0.85',
      requireApproval: false,
      onConflict: 'skip_if_set',
      isActive: true,
      isSystem: true,
      sequence: 110,
      ownerModuleCode: 'employees',
    },
  ],
}
