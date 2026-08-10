/**
 * Sample e-invoicing certificate stubs — admin replaces with real CSIDs
 * after registering with the tax authority. noupdate=true so these
 * placeholders are not re-imported and overwritten.
 */
export default {
  model: 'acc_einvoice_certificates',
  noupdate: true,
  records: [
    {
      xmlid: 'einv.cert_ksa_sandbox',
      code: 'ksa_zatca_sandbox', name: 'KSA ZATCA — sandbox',
      standard: 'zatca', phase: 'sandbox',
      countryCode: 'SA',
      issuerName: 'ZATCA Sandbox CA', subjectName: 'My Test Company',
      state: 'csr_generated',
      apiEndpoint: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal',
      portalUrl: 'https://fatoora.zatca.gov.sa',
      notes: 'Replace with production CSID after onboarding.',
    },
    {
      xmlid: 'einv.cert_eu_peppol',
      code: 'eu_peppol', name: 'EU Peppol — Access Point',
      standard: 'peppol', phase: 'production',
      issuerName: 'Peppol Authority', subjectName: 'My Company',
      state: 'draft',
      apiEndpoint: 'https://peppol-mlr-ap.peppol.eu',
      portalUrl: 'https://peppol.eu',
    },
    {
      xmlid: 'einv.cert_eg_eta',
      code: 'eg_eta', name: 'Egypt ETA — production',
      standard: 'egypt_eta', phase: 'production',
      countryCode: 'EG',
      state: 'draft',
      apiEndpoint: 'https://api.invoicing.eta.gov.eg',
      portalUrl: 'https://invoicing.eta.gov.eg',
    },
  ],
}
