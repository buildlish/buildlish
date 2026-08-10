/**
 * Global catalog of statutory branch registration kinds.
 *
 * Sourced from ZenHR / Odoo HR / ERPNext + first-hand experience
 * across GCC, EU, UK, US, CA, IN, SG, HK, TH, ID, PH, BR, MX, ZA,
 * NG, KE, EG, TR, VN, JP, CN, PK, BD, AU, NZ, NO, SE.
 *
 * Any org can add new kinds via UI without a schema migration.
 * Rows are noupdate so tenants can rename/localise without our
 * seed overwriting their edits — but new rows we add later WILL
 * appear (noupdate is per-row on xmlid presence, not the whole set).
 */
export default {
  model: 'hr_branch_registration_kinds',
  noupdate: true,
  records: [
    // ─────────────────────────────────────────────────────────────
    // GLOBAL / DEFAULT
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_company_registration_number', code: 'COMPANY_REG_NO', name: 'Company Registration Number', category: 'company_incorporation', isGlobalConcept: true, isMandatoryDefault: true, typicalRenewalCadence: 'lifetime', typicalFilingFrequency: 'none', description: 'Generic company/business registration number issued at incorporation.', sequence: 10 },
    { xmlid: 'hremp.regkind_trade_license_general', code: 'TRADE_LICENSE', name: 'Trade License', category: 'trade_license', isGlobalConcept: true, isMandatoryDefault: true, typicalRenewalCadence: 'annual', description: 'General commercial/trade license from the local municipality or ministry of commerce.', sequence: 20 },
    { xmlid: 'hremp.regkind_chamber_of_commerce', code: 'CHAMBER_MEMBERSHIP', name: 'Chamber of Commerce Membership', category: 'chamber_of_commerce', isGlobalConcept: true, typicalRenewalCadence: 'annual', sequence: 30 },
    { xmlid: 'hremp.regkind_vat_registration', code: 'VAT_REG', name: 'VAT Registration', category: 'tax_authority', isGlobalConcept: true, coversPayrollTax: false, typicalFilingFrequency: 'quarterly', description: 'Value-Added Tax registration.', sequence: 40 },
    { xmlid: 'hremp.regkind_gst_registration', code: 'GST_REG', name: 'GST Registration', category: 'tax_authority', isGlobalConcept: true, typicalFilingFrequency: 'monthly', description: 'Goods & Services Tax registration.', sequence: 41 },
    { xmlid: 'hremp.regkind_sales_tax_registration', code: 'SALES_TAX_REG', name: 'Sales Tax Registration', category: 'tax_authority', isGlobalConcept: true, typicalFilingFrequency: 'monthly', sequence: 42 },
    { xmlid: 'hremp.regkind_corporate_income_tax_id', code: 'CORP_TAX_ID', name: 'Corporate Income Tax ID', category: 'tax_authority', isGlobalConcept: true, typicalFilingFrequency: 'annual', sequence: 50 },
    { xmlid: 'hremp.regkind_payroll_tax_registration', code: 'PAYROLL_TAX_REG', name: 'Payroll Tax Registration', category: 'tax_authority', isGlobalConcept: true, coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 51 },
    { xmlid: 'hremp.regkind_withholding_tax_registration', code: 'WHT_REG', name: 'Withholding Tax Registration', category: 'tax_authority', isGlobalConcept: true, coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 52 },
    { xmlid: 'hremp.regkind_social_security_general', code: 'SOC_SEC_GEN', name: 'Social Security (Generic)', category: 'social_security', isGlobalConcept: true, coversPension: true, coversUnemployment: true, coversWorkInjury: true, typicalFilingFrequency: 'monthly', sequence: 60 },
    { xmlid: 'hremp.regkind_workers_compensation_general', code: 'WORKERS_COMP_GEN', name: 'Workers Compensation (Generic)', category: 'workers_compensation', isGlobalConcept: true, coversWorkInjury: true, typicalRenewalCadence: 'annual', sequence: 61 },
    { xmlid: 'hremp.regkind_unemployment_insurance_general', code: 'UNEMP_INS_GEN', name: 'Unemployment Insurance (Generic)', category: 'unemployment_insurance', isGlobalConcept: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 62 },
    { xmlid: 'hremp.regkind_gdpr_data_protection', code: 'GDPR_REG', name: 'GDPR Data Protection Registration', category: 'data_protection', isGlobalConcept: true, description: 'EU General Data Protection Regulation controller registration.', sequence: 70 },
    { xmlid: 'hremp.regkind_ccpa_california', code: 'CCPA_REG', name: 'CCPA Registration (California)', countryCode: 'US', jurisdictionSubdivision: 'California', category: 'data_protection', sequence: 71 },
    { xmlid: 'hremp.regkind_import_export_license', code: 'IMPORT_EXPORT_LIC', name: 'Import/Export License', category: 'import_export', isGlobalConcept: true, typicalRenewalCadence: 'annual', sequence: 80 },
    { xmlid: 'hremp.regkind_municipal_operating_license', code: 'MUNICIPAL_LIC', name: 'Municipal Operating License', category: 'municipal_local', isGlobalConcept: true, typicalRenewalCadence: 'annual', sequence: 81 },
    { xmlid: 'hremp.regkind_sector_regulator_license', code: 'SECTOR_REG_LIC', name: 'Sector Regulator License', category: 'sector_regulator', isGlobalConcept: true, typicalRenewalCadence: 'annual', description: 'Sector-specific license (financial, health, aviation, food safety, construction, etc.).', sequence: 82 },
    { xmlid: 'hremp.regkind_iso_9001', code: 'ISO_9001', name: 'ISO 9001 (Quality Management)', category: 'iso_certification', isGlobalConcept: true, typicalRenewalCadence: 'triennial', sequence: 90 },
    { xmlid: 'hremp.regkind_iso_27001', code: 'ISO_27001', name: 'ISO 27001 (Information Security)', category: 'iso_certification', isGlobalConcept: true, typicalRenewalCadence: 'triennial', sequence: 91 },
    { xmlid: 'hremp.regkind_iso_45001', code: 'ISO_45001', name: 'ISO 45001 (Occupational Health & Safety)', category: 'iso_certification', isGlobalConcept: true, typicalRenewalCadence: 'triennial', sequence: 92 },

    // ─────────────────────────────────────────────────────────────
    // KSA — Saudi Arabia
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_gosi_ksa', code: 'GOSI_KSA', name: 'GOSI (General Organization for Social Insurance)', localName: 'التأمينات الاجتماعية', countryCode: 'SA', countryName: 'Saudi Arabia', category: 'social_security', issuingAuthorityName: 'General Organization for Social Insurance', authorityWebsite: 'https://www.gosi.gov.sa', coversPension: true, coversWorkInjury: true, coversUnemployment: true, typicalEmployerRatePercent: 12.0, typicalEmployeeRatePercent: 10.0, typicalFilingFrequency: 'monthly', typicalCurrencyCode: 'SAR', sequence: 100 },
    { xmlid: 'hremp.regkind_wps_ksa', code: 'WPS_KSA', name: 'WPS (Wage Protection System — KSA / Mudad)', countryCode: 'SA', category: 'wage_protection_system', issuingAuthorityName: 'Ministry of Human Resources', authorityWebsite: 'https://mudad.com.sa', typicalFilingFrequency: 'monthly', description: 'Salary disbursement through banks in SAR to comply with MHRSD wage protection.', sequence: 101 },
    { xmlid: 'hremp.regkind_mudad_ksa', code: 'MUDAD_KSA', name: 'Mudad (KSA Payroll Portal)', countryCode: 'SA', category: 'labour_ministry', authorityWebsite: 'https://mudad.com.sa', typicalFilingFrequency: 'monthly', sequence: 102 },
    { xmlid: 'hremp.regkind_qiwa_ksa', code: 'QIWA_KSA', name: 'Qiwa (KSA Labour Portal)', countryCode: 'SA', category: 'labour_ministry', authorityWebsite: 'https://qiwa.sa', description: 'Contracts, transfers, occupation changes portal.', sequence: 103 },
    { xmlid: 'hremp.regkind_muqeem_ksa', code: 'MUQEEM_KSA', name: 'Muqeem (KSA Iqama/Residency Portal)', countryCode: 'SA', category: 'immigration_work_permit', authorityWebsite: 'https://muqeem.sa', sequence: 104 },
    { xmlid: 'hremp.regkind_nitaqat_ksa', code: 'NITAQAT_KSA', name: 'Nitaqat (Saudization Programme)', countryCode: 'SA', category: 'nationalisation_quota', authorityWebsite: 'https://qiwa.sa', description: 'Saudization tier classification: Platinum/Green/Yellow/Red.', sequence: 105 },
    { xmlid: 'hremp.regkind_saudization_certificate', code: 'SAUDIZATION_CERT', name: 'Saudization Certificate', countryCode: 'SA', category: 'nationalisation_quota', typicalRenewalCadence: 'annual', sequence: 106 },
    { xmlid: 'hremp.regkind_zakat_income_ksa', code: 'ZATCA_KSA', name: 'ZATCA (Zakat, Tax and Customs Authority)', countryCode: 'SA', category: 'tax_authority', authorityWebsite: 'https://zatca.gov.sa', typicalFilingFrequency: 'monthly', sequence: 107 },

    // ─────────────────────────────────────────────────────────────
    // UAE
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_mohre_uae', code: 'MOHRE_UAE', name: 'MOHRE (Ministry of Human Resources & Emiratisation)', localName: 'وزارة الموارد البشرية والتوطين', countryCode: 'AE', countryName: 'United Arab Emirates', category: 'labour_ministry', authorityWebsite: 'https://www.mohre.gov.ae', description: 'Establishment card and labour contract registration.', typicalRenewalCadence: 'biennial', sequence: 110 },
    { xmlid: 'hremp.regkind_wps_uae', code: 'WPS_UAE', name: 'WPS (Wage Protection System — UAE)', countryCode: 'AE', category: 'wage_protection_system', authorityWebsite: 'https://www.mohre.gov.ae', typicalFilingFrequency: 'monthly', typicalCurrencyCode: 'AED', sequence: 111 },
    { xmlid: 'hremp.regkind_emiratization_certificate', code: 'EMIRATIZATION_CERT', name: 'Emiratisation / Nafis Certificate', countryCode: 'AE', category: 'nationalisation_quota', typicalRenewalCadence: 'annual', sequence: 112 },
    { xmlid: 'hremp.regkind_giib_uae', code: 'GPSSA_UAE', name: 'GPSSA (Pension for UAE Nationals)', countryCode: 'AE', category: 'social_security', coversPension: true, appliesToNationalsOnlyDefault: true, typicalEmployerRatePercent: 12.5, typicalEmployeeRatePercent: 5.0, typicalFilingFrequency: 'monthly', sequence: 113 },
    { xmlid: 'hremp.regkind_dha_dubai', code: 'DHA_INS_UAE', name: 'DHA (Dubai Health Authority) Insurance', countryCode: 'AE', jurisdictionSubdivision: 'Dubai', category: 'health_insurance', coversMedical: true, sequence: 114 },
    { xmlid: 'hremp.regkind_haad_abudhabi', code: 'HAAD_INS_UAE', name: 'HAAD (Abu Dhabi) Insurance', countryCode: 'AE', jurisdictionSubdivision: 'Abu Dhabi', category: 'health_insurance', coversMedical: true, sequence: 115 },
    { xmlid: 'hremp.regkind_uae_corporate_tax', code: 'CT_UAE', name: 'UAE Corporate Tax Registration (FTA)', countryCode: 'AE', category: 'tax_authority', authorityWebsite: 'https://tax.gov.ae', typicalFilingFrequency: 'annual', sequence: 116 },
    { xmlid: 'hremp.regkind_uae_vat', code: 'VAT_UAE', name: 'UAE VAT Registration (FTA)', countryCode: 'AE', category: 'tax_authority', typicalFilingFrequency: 'quarterly', sequence: 117 },
    { xmlid: 'hremp.regkind_uae_esr', code: 'ESR_UAE', name: 'UAE Economic Substance Regulations', countryCode: 'AE', category: 'sector_regulator', typicalFilingFrequency: 'annual', sequence: 118 },
    { xmlid: 'hremp.regkind_dubai_trade_license', code: 'DED_LICENSE_UAE', name: 'DED Trade License (Dubai)', countryCode: 'AE', jurisdictionSubdivision: 'Dubai', category: 'trade_license', typicalRenewalCadence: 'annual', sequence: 119 },

    // ─────────────────────────────────────────────────────────────
    // Other GCC
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_wps_bahrain', code: 'WPS_BH', name: 'WPS Bahrain (LMRA)', countryCode: 'BH', category: 'wage_protection_system', typicalFilingFrequency: 'monthly', sequence: 120 },
    { xmlid: 'hremp.regkind_gosi_bahrain', code: 'SIO_BH', name: 'SIO Bahrain (Social Insurance)', countryCode: 'BH', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 121 },
    { xmlid: 'hremp.regkind_lmra_bahrain', code: 'LMRA_BH', name: 'LMRA (Labour Market Regulatory Authority)', countryCode: 'BH', category: 'labour_ministry', sequence: 122 },
    { xmlid: 'hremp.regkind_wps_kuwait', code: 'WPS_KW', name: 'WPS Kuwait (PIFSS)', countryCode: 'KW', category: 'wage_protection_system', typicalFilingFrequency: 'monthly', sequence: 123 },
    { xmlid: 'hremp.regkind_pifss_kuwait', code: 'PIFSS_KW', name: 'PIFSS Kuwait (Public Institution for Social Security)', countryCode: 'KW', category: 'social_security', appliesToNationalsOnlyDefault: true, coversPension: true, typicalFilingFrequency: 'monthly', sequence: 124 },
    { xmlid: 'hremp.regkind_wps_oman', code: 'WPS_OM', name: 'WPS Oman (PASI)', countryCode: 'OM', category: 'wage_protection_system', typicalFilingFrequency: 'monthly', sequence: 125 },
    { xmlid: 'hremp.regkind_pasi_oman', code: 'PASI_OM', name: 'PASI Oman (Public Authority for Social Insurance)', countryCode: 'OM', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 126 },
    { xmlid: 'hremp.regkind_omanization_certificate', code: 'OMANIZATION_CERT', name: 'Omanization Certificate', countryCode: 'OM', category: 'nationalisation_quota', typicalRenewalCadence: 'annual', sequence: 127 },
    { xmlid: 'hremp.regkind_wps_qatar', code: 'WPS_QA', name: 'WPS Qatar', countryCode: 'QA', category: 'wage_protection_system', typicalFilingFrequency: 'monthly', sequence: 128 },
    { xmlid: 'hremp.regkind_gria_qatar', code: 'GRSIA_QA', name: 'GRSIA Qatar (Retirement & Social Insurance)', countryCode: 'QA', category: 'social_security', appliesToNationalsOnlyDefault: true, coversPension: true, typicalFilingFrequency: 'monthly', sequence: 129 },
    { xmlid: 'hremp.regkind_qatarization_certificate', code: 'QATARIZATION_CERT', name: 'Qatarization Certificate', countryCode: 'QA', category: 'nationalisation_quota', typicalRenewalCadence: 'annual', sequence: 130 },

    // ─────────────────────────────────────────────────────────────
    // Egypt / Jordan / Turkey / Lebanon
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_msar_egypt', code: 'NSSF_EG', name: 'NSSF Egypt (National Social Insurance)', countryCode: 'EG', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 140 },
    { xmlid: 'hremp.regkind_ssc_jordan', code: 'SSC_JO', name: 'SSC Jordan (Social Security Corporation)', countryCode: 'JO', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 141 },
    { xmlid: 'hremp.regkind_sgk_turkey', code: 'SGK_TR', name: 'SGK Turkey (Sosyal Güvenlik Kurumu)', countryCode: 'TR', category: 'social_security', coversPension: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 142 },
    { xmlid: 'hremp.regkind_nssf_lebanon', code: 'NSSF_LB', name: 'NSSF Lebanon', countryCode: 'LB', category: 'social_security', typicalFilingFrequency: 'monthly', sequence: 143 },

    // ─────────────────────────────────────────────────────────────
    // United States
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_ssa_us_ein', code: 'EIN_US', name: 'EIN (Employer Identification Number)', countryCode: 'US', countryName: 'United States', category: 'tax_authority', issuingAuthorityName: 'Internal Revenue Service', authorityWebsite: 'https://www.irs.gov', sequence: 150 },
    { xmlid: 'hremp.regkind_ssa_us_state', code: 'STATE_TAX_ID_US', name: 'State Tax ID (US)', countryCode: 'US', category: 'tax_authority', typicalFilingFrequency: 'quarterly', sequence: 151 },
    { xmlid: 'hremp.regkind_futa_us', code: 'FUTA_US', name: 'FUTA (Federal Unemployment Tax Act)', countryCode: 'US', category: 'unemployment_insurance', coversUnemployment: true, typicalEmployerRatePercent: 6.0, typicalFilingFrequency: 'quarterly', sequence: 152 },
    { xmlid: 'hremp.regkind_suta_us', code: 'SUTA_US', name: 'SUTA (State Unemployment Tax)', countryCode: 'US', category: 'unemployment_insurance', coversUnemployment: true, typicalFilingFrequency: 'quarterly', sequence: 153 },
    { xmlid: 'hremp.regkind_workers_comp_us', code: 'WORKERS_COMP_US', name: 'Workers Compensation Insurance (US)', countryCode: 'US', category: 'workers_compensation', coversWorkInjury: true, typicalRenewalCadence: 'annual', sequence: 154 },
    { xmlid: 'hremp.regkind_w2_efile_registration', code: 'W2_EFILE_US', name: 'W-2 e-File Registration (SSA BSO)', countryCode: 'US', category: 'tax_authority', typicalFilingFrequency: 'annual', sequence: 155 },
    { xmlid: 'hremp.regkind_aca_reporting', code: 'ACA_REPORTING_US', name: 'ACA Reporting (1094-C/1095-C)', countryCode: 'US', category: 'health_insurance', typicalFilingFrequency: 'annual', sequence: 156 },
    { xmlid: 'hremp.regkind_us_state_new_hire', code: 'STATE_NEW_HIRE_US', name: 'State New Hire Reporting', countryCode: 'US', category: 'labour_ministry', typicalFilingFrequency: 'event_triggered', sequence: 157 },
    { xmlid: 'hremp.regkind_us_de_llc_franchise', code: 'DE_LLC_FRANCHISE', name: 'Delaware LLC Franchise Tax', countryCode: 'US', jurisdictionSubdivision: 'Delaware', category: 'tax_authority', typicalRenewalCadence: 'annual', sequence: 158 },
    { xmlid: 'hremp.regkind_us_ca_secretary_of_state', code: 'CA_SOS_US', name: 'California Secretary of State Registration', countryCode: 'US', jurisdictionSubdivision: 'California', category: 'company_incorporation', typicalRenewalCadence: 'biennial', sequence: 159 },

    // ─────────────────────────────────────────────────────────────
    // UK
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_paye_uk', code: 'PAYE_UK', name: 'PAYE (Pay As You Earn — UK)', countryCode: 'GB', countryName: 'United Kingdom', category: 'tax_authority', issuingAuthorityName: 'HM Revenue & Customs', authorityWebsite: 'https://www.gov.uk/hmrc', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 160 },
    { xmlid: 'hremp.regkind_ni_uk', code: 'NI_UK', name: 'National Insurance Employer Reference', countryCode: 'GB', category: 'social_security', coversPension: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 161 },
    { xmlid: 'hremp.regkind_auto_enrolment_pension_uk', code: 'AUTO_ENROL_PENSION_UK', name: 'Auto-Enrolment Pension (TPR)', countryCode: 'GB', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', typicalEmployerRatePercent: 3.0, typicalEmployeeRatePercent: 5.0, sequence: 162 },
    { xmlid: 'hremp.regkind_ico_registration_uk', code: 'ICO_UK', name: 'ICO Registration (Data Protection — UK)', countryCode: 'GB', category: 'data_protection', typicalRenewalCadence: 'annual', sequence: 163 },
    { xmlid: 'hremp.regkind_companies_house_uk', code: 'CH_UK', name: 'Companies House Registration', countryCode: 'GB', category: 'company_incorporation', authorityWebsite: 'https://www.gov.uk/government/organisations/companies-house', typicalFilingFrequency: 'annual', sequence: 164 },
    { xmlid: 'hremp.regkind_vat_uk', code: 'VAT_UK', name: 'UK VAT Registration', countryCode: 'GB', category: 'tax_authority', typicalFilingFrequency: 'quarterly', sequence: 165 },

    // ─────────────────────────────────────────────────────────────
    // EU — Germany / France / Italy / Netherlands / Spain / Belgium
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_krankenversicherung_germany', code: 'KV_DE', name: 'Krankenversicherung (Statutory Health Insurance — DE)', countryCode: 'DE', countryName: 'Germany', category: 'health_insurance', coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 170 },
    { xmlid: 'hremp.regkind_rentenversicherung_germany', code: 'RV_DE', name: 'Rentenversicherung (Statutory Pension — DE)', countryCode: 'DE', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 171 },
    { xmlid: 'hremp.regkind_unfallversicherung_germany', code: 'UV_DE', name: 'Unfallversicherung (Accident Insurance — DE)', countryCode: 'DE', category: 'workers_compensation', coversWorkInjury: true, sequence: 172 },
    { xmlid: 'hremp.regkind_arbeitgebernummer_de', code: 'BA_ID_DE', name: 'Arbeitgebernummer (Bundesagentur für Arbeit)', countryCode: 'DE', category: 'labour_ministry', sequence: 173 },
    { xmlid: 'hremp.regkind_handelsregister_de', code: 'HREG_DE', name: 'Handelsregister (Commercial Register — DE)', countryCode: 'DE', category: 'company_incorporation', sequence: 174 },
    { xmlid: 'hremp.regkind_urssaf_france', code: 'URSSAF_FR', name: 'URSSAF (Social Security Collection — FR)', countryCode: 'FR', countryName: 'France', category: 'social_security', coversPension: true, coversMedical: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 175 },
    { xmlid: 'hremp.regkind_agirc_arrco_france', code: 'AGIRC_ARRCO_FR', name: 'AGIRC-ARRCO (Complementary Pension — FR)', countryCode: 'FR', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 176 },
    { xmlid: 'hremp.regkind_assurance_maladie_france', code: 'ASSMAL_FR', name: 'Assurance Maladie (Statutory Health — FR)', countryCode: 'FR', category: 'health_insurance', coversMedical: true, sequence: 177 },
    { xmlid: 'hremp.regkind_siret_france', code: 'SIRET_FR', name: 'SIRET (Establishment Register — FR)', countryCode: 'FR', category: 'company_incorporation', sequence: 178 },
    { xmlid: 'hremp.regkind_inps_italy', code: 'INPS_IT', name: 'INPS (Istituto Nazionale della Previdenza Sociale — IT)', countryCode: 'IT', countryName: 'Italy', category: 'social_security', coversPension: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 179 },
    { xmlid: 'hremp.regkind_inail_italy', code: 'INAIL_IT', name: 'INAIL (Workers Comp — IT)', countryCode: 'IT', category: 'workers_compensation', coversWorkInjury: true, sequence: 180 },
    { xmlid: 'hremp.regkind_uwv_nl', code: 'UWV_NL', name: 'UWV (Employee Insurance Agency — NL)', countryCode: 'NL', countryName: 'Netherlands', category: 'social_security', coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 181 },
    { xmlid: 'hremp.regkind_belastingdienst_nl', code: 'BELASTING_NL', name: 'Belastingdienst Loonheffingennummer (Payroll Tax — NL)', countryCode: 'NL', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 182 },
    { xmlid: 'hremp.regkind_seg_social_es', code: 'TGSS_ES', name: 'TGSS (Seguridad Social — ES)', countryCode: 'ES', countryName: 'Spain', category: 'social_security', coversPension: true, coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 183 },
    { xmlid: 'hremp.regkind_onss_be', code: 'ONSS_BE', name: 'ONSS/RSZ (Social Security — BE)', countryCode: 'BE', countryName: 'Belgium', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 184 },
    { xmlid: 'hremp.regkind_aetat_norway', code: 'NAV_NO', name: 'NAV (Norwegian Labour & Welfare)', countryCode: 'NO', countryName: 'Norway', category: 'social_security', coversPension: true, coversUnemployment: true, sequence: 185 },
    { xmlid: 'hremp.regkind_skatteverket_sweden', code: 'SKV_SE', name: 'Skatteverket (Tax Agency — SE)', countryCode: 'SE', countryName: 'Sweden', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 186 },

    // ─────────────────────────────────────────────────────────────
    // Canada
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_cra_business_number', code: 'CRA_BN_CA', name: 'CRA Business Number', countryCode: 'CA', countryName: 'Canada', category: 'tax_authority', authorityWebsite: 'https://www.canada.ca/en/revenue-agency.html', sequence: 190 },
    { xmlid: 'hremp.regkind_cpp_canada', code: 'CPP_CA', name: 'CPP (Canada Pension Plan)', countryCode: 'CA', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 191 },
    { xmlid: 'hremp.regkind_qpp_quebec', code: 'QPP_QC_CA', name: 'QPP (Régime des Rentes du Québec)', countryCode: 'CA', jurisdictionSubdivision: 'Quebec', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 192 },
    { xmlid: 'hremp.regkind_ei_canada', code: 'EI_CA', name: 'EI (Employment Insurance — CA)', countryCode: 'CA', category: 'unemployment_insurance', coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 193 },
    { xmlid: 'hremp.regkind_wsib_ontario', code: 'WSIB_ON_CA', name: 'WSIB Ontario (Workplace Safety & Insurance)', countryCode: 'CA', jurisdictionSubdivision: 'Ontario', category: 'workers_compensation', coversWorkInjury: true, typicalFilingFrequency: 'quarterly', sequence: 194 },
    { xmlid: 'hremp.regkind_wcb_alberta', code: 'WCB_AB_CA', name: 'WCB Alberta (Workers Compensation Board)', countryCode: 'CA', jurisdictionSubdivision: 'Alberta', category: 'workers_compensation', coversWorkInjury: true, sequence: 195 },

    // ─────────────────────────────────────────────────────────────
    // Australia / New Zealand
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_abn_australia', code: 'ABN_AU', name: 'ABN (Australian Business Number)', countryCode: 'AU', countryName: 'Australia', category: 'tax_authority', sequence: 200 },
    { xmlid: 'hremp.regkind_ato_paygw_australia', code: 'PAYGW_AU', name: 'PAYG Withholding (ATO)', countryCode: 'AU', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 201 },
    { xmlid: 'hremp.regkind_super_registration_australia', code: 'SUPER_AU', name: 'Superannuation Registration', countryCode: 'AU', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 11.5, typicalFilingFrequency: 'quarterly', sequence: 202 },
    { xmlid: 'hremp.regkind_workcover_au', code: 'WORKCOVER_AU', name: 'WorkCover Insurance (AU)', countryCode: 'AU', category: 'workers_compensation', coversWorkInjury: true, typicalRenewalCadence: 'annual', sequence: 203 },
    { xmlid: 'hremp.regkind_ird_new_zealand', code: 'IRD_NZ', name: 'IRD (Inland Revenue — NZ)', countryCode: 'NZ', countryName: 'New Zealand', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 204 },
    { xmlid: 'hremp.regkind_kiwisaver_nz', code: 'KIWISAVER_NZ', name: 'KiwiSaver Registration', countryCode: 'NZ', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 3.0, typicalEmployeeRatePercent: 3.0, sequence: 205 },
    { xmlid: 'hremp.regkind_acc_nz', code: 'ACC_NZ', name: 'ACC (Accident Compensation — NZ)', countryCode: 'NZ', category: 'workers_compensation', coversWorkInjury: true, typicalRenewalCadence: 'annual', sequence: 206 },

    // ─────────────────────────────────────────────────────────────
    // India
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_epf_india', code: 'EPF_IN', name: 'EPF (Employees Provident Fund — IN)', countryCode: 'IN', countryName: 'India', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 12.0, typicalEmployeeRatePercent: 12.0, typicalFilingFrequency: 'monthly', sequence: 210 },
    { xmlid: 'hremp.regkind_esi_india', code: 'ESI_IN', name: 'ESI (Employee State Insurance — IN)', countryCode: 'IN', category: 'health_insurance', coversMedical: true, coversWorkInjury: true, typicalEmployerRatePercent: 3.25, typicalEmployeeRatePercent: 0.75, typicalFilingFrequency: 'monthly', sequence: 211 },
    { xmlid: 'hremp.regkind_pt_india', code: 'PT_IN', name: 'Professional Tax (State-Level — IN)', countryCode: 'IN', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 212 },
    { xmlid: 'hremp.regkind_lwf_india', code: 'LWF_IN', name: 'Labour Welfare Fund (IN)', countryCode: 'IN', category: 'workplace_welfare', typicalFilingFrequency: 'half_yearly', sequence: 213 },
    { xmlid: 'hremp.regkind_gratuity_trust_india', code: 'GRAT_TRUST_IN', name: 'Gratuity Trust Registration (IN)', countryCode: 'IN', category: 'gratuity_trust', sequence: 214 },
    { xmlid: 'hremp.regkind_tan_india', code: 'TAN_IN', name: 'TAN (Tax Deduction Account Number — IN)', countryCode: 'IN', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'quarterly', sequence: 215 },
    { xmlid: 'hremp.regkind_pan_india', code: 'PAN_IN', name: 'PAN (Permanent Account Number — IN)', countryCode: 'IN', category: 'tax_authority', sequence: 216 },
    { xmlid: 'hremp.regkind_shops_est_in', code: 'SHOPS_EST_IN', name: 'Shops & Establishments Registration (IN)', countryCode: 'IN', category: 'labour_ministry', typicalRenewalCadence: 'annual', sequence: 217 },
    { xmlid: 'hremp.regkind_gstin_in', code: 'GSTIN_IN', name: 'GSTIN (Goods & Services Tax — IN)', countryCode: 'IN', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 218 },

    // ─────────────────────────────────────────────────────────────
    // Singapore / HK / Malaysia / Thailand / Indonesia / Philippines / VN / JP / CN / KR
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_cpf_singapore', code: 'CPF_SG', name: 'CPF (Central Provident Fund — SG)', countryCode: 'SG', countryName: 'Singapore', category: 'pension_provident', coversPension: true, coversMedical: true, typicalEmployerRatePercent: 17.0, typicalEmployeeRatePercent: 20.0, typicalFilingFrequency: 'monthly', sequence: 220 },
    { xmlid: 'hremp.regkind_iras_sg', code: 'IRAS_SG', name: 'IRAS (Inland Revenue — SG)', countryCode: 'SG', category: 'tax_authority', typicalFilingFrequency: 'annual', sequence: 221 },
    { xmlid: 'hremp.regkind_mpf_hong_kong', code: 'MPF_HK', name: 'MPF (Mandatory Provident Fund — HK)', countryCode: 'HK', countryName: 'Hong Kong', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 5.0, typicalEmployeeRatePercent: 5.0, typicalFilingFrequency: 'monthly', sequence: 222 },
    { xmlid: 'hremp.regkind_ird_hk', code: 'IRD_HK', name: 'IRD (Inland Revenue — HK)', countryCode: 'HK', category: 'tax_authority', typicalFilingFrequency: 'annual', sequence: 223 },
    { xmlid: 'hremp.regkind_epf_my', code: 'EPF_MY', name: 'EPF (Employees Provident Fund — MY / KWSP)', countryCode: 'MY', countryName: 'Malaysia', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 13.0, typicalEmployeeRatePercent: 11.0, typicalFilingFrequency: 'monthly', sequence: 224 },
    { xmlid: 'hremp.regkind_socso_my', code: 'SOCSO_MY', name: 'SOCSO (Social Security — MY)', countryCode: 'MY', category: 'social_security', coversWorkInjury: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 225 },
    { xmlid: 'hremp.regkind_lhdn_my', code: 'LHDN_MY', name: 'LHDN (Inland Revenue — MY)', countryCode: 'MY', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 226 },
    { xmlid: 'hremp.regkind_sso_thailand', code: 'SSO_TH', name: 'SSO (Social Security Office — TH)', countryCode: 'TH', countryName: 'Thailand', category: 'social_security', coversPension: true, coversMedical: true, typicalEmployerRatePercent: 5.0, typicalEmployeeRatePercent: 5.0, typicalFilingFrequency: 'monthly', sequence: 227 },
    { xmlid: 'hremp.regkind_jamsostek_indonesia', code: 'BPJS_ID', name: 'BPJS Ketenagakerjaan / Kesehatan (ID)', countryCode: 'ID', countryName: 'Indonesia', category: 'social_security', coversPension: true, coversMedical: true, coversWorkInjury: true, typicalFilingFrequency: 'monthly', sequence: 228 },
    { xmlid: 'hremp.regkind_sss_philippines', code: 'SSS_PH', name: 'SSS (Social Security System — PH)', countryCode: 'PH', countryName: 'Philippines', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 229 },
    { xmlid: 'hremp.regkind_philhealth_philippines', code: 'PHILHEALTH_PH', name: 'PhilHealth (PH)', countryCode: 'PH', category: 'health_insurance', coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 230 },
    { xmlid: 'hremp.regkind_pagibig_philippines', code: 'PAGIBIG_PH', name: 'Pag-IBIG Fund (Housing — PH)', countryCode: 'PH', category: 'workplace_welfare', typicalFilingFrequency: 'monthly', sequence: 231 },
    { xmlid: 'hremp.regkind_bir_ph', code: 'BIR_PH', name: 'BIR (Bureau of Internal Revenue — PH)', countryCode: 'PH', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 232 },
    { xmlid: 'hremp.regkind_vss_vn', code: 'VSS_VN', name: 'VSS (Vietnam Social Security)', countryCode: 'VN', countryName: 'Vietnam', category: 'social_security', coversPension: true, coversMedical: true, coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 233 },
    { xmlid: 'hremp.regkind_shakai_hoken_jp', code: 'SHAKAI_HOKEN_JP', name: 'Shakai Hoken (Social Insurance — JP)', countryCode: 'JP', countryName: 'Japan', category: 'social_security', coversPension: true, coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 234 },
    { xmlid: 'hremp.regkind_koyou_hoken_jp', code: 'KOYOU_HOKEN_JP', name: 'Koyou Hoken (Employment Insurance — JP)', countryCode: 'JP', category: 'unemployment_insurance', coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 235 },
    { xmlid: 'hremp.regkind_zengin_jp', code: 'ZENGIN_JP', name: 'Zengin Payroll Bank Registration (JP)', countryCode: 'JP', category: 'wage_protection_system', typicalFilingFrequency: 'monthly', sequence: 236 },
    { xmlid: 'hremp.regkind_shebao_cn', code: 'SHEBAO_CN', name: 'Shebao (Social Insurance — CN)', countryCode: 'CN', countryName: 'China', category: 'social_security', coversPension: true, coversMedical: true, coversUnemployment: true, coversWorkInjury: true, typicalFilingFrequency: 'monthly', sequence: 237 },
    { xmlid: 'hremp.regkind_housing_fund_cn', code: 'HFUND_CN', name: 'Housing Provident Fund (CN)', countryCode: 'CN', category: 'workplace_welfare', typicalFilingFrequency: 'monthly', sequence: 238 },
    { xmlid: 'hremp.regkind_kr_4insurance', code: '4INS_KR', name: '4 Major Social Insurances (KR)', countryCode: 'KR', countryName: 'South Korea', category: 'social_security', coversPension: true, coversMedical: true, coversUnemployment: true, coversWorkInjury: true, typicalFilingFrequency: 'monthly', sequence: 239 },

    // ─────────────────────────────────────────────────────────────
    // Latin America
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_inss_brazil', code: 'INSS_BR', name: 'INSS (Social Security — BR)', countryCode: 'BR', countryName: 'Brazil', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 250 },
    { xmlid: 'hremp.regkind_fgts_brazil', code: 'FGTS_BR', name: 'FGTS (Time-of-Service Guarantee Fund — BR)', countryCode: 'BR', category: 'workplace_welfare', typicalEmployerRatePercent: 8.0, typicalFilingFrequency: 'monthly', sequence: 251 },
    { xmlid: 'hremp.regkind_esocial_br', code: 'ESOCIAL_BR', name: 'eSocial (Unified Reporting — BR)', countryCode: 'BR', category: 'labour_ministry', typicalFilingFrequency: 'monthly', sequence: 252 },
    { xmlid: 'hremp.regkind_imss_mexico', code: 'IMSS_MX', name: 'IMSS (Social Security — MX)', countryCode: 'MX', countryName: 'Mexico', category: 'social_security', coversPension: true, coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 253 },
    { xmlid: 'hremp.regkind_infonavit_mexico', code: 'INFONAVIT_MX', name: 'INFONAVIT (Housing — MX)', countryCode: 'MX', category: 'workplace_welfare', typicalEmployerRatePercent: 5.0, typicalFilingFrequency: 'monthly', sequence: 254 },
    { xmlid: 'hremp.regkind_sat_mexico', code: 'SAT_MX', name: 'SAT (Tax Administration — MX)', countryCode: 'MX', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 255 },
    { xmlid: 'hremp.regkind_afip_argentina', code: 'AFIP_AR', name: 'AFIP (Federal Tax Authority — AR)', countryCode: 'AR', countryName: 'Argentina', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 256 },
    { xmlid: 'hremp.regkind_dian_co', code: 'DIAN_CO', name: 'DIAN (Tax Authority — CO)', countryCode: 'CO', countryName: 'Colombia', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 257 },
    { xmlid: 'hremp.regkind_sunat_pe', code: 'SUNAT_PE', name: 'SUNAT (Tax Authority — PE)', countryCode: 'PE', countryName: 'Peru', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 258 },

    // ─────────────────────────────────────────────────────────────
    // Africa
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_sars_south_africa', code: 'SARS_ZA', name: 'SARS (South African Revenue Service)', countryCode: 'ZA', countryName: 'South Africa', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 260 },
    { xmlid: 'hremp.regkind_uif_south_africa', code: 'UIF_ZA', name: 'UIF (Unemployment Insurance Fund — ZA)', countryCode: 'ZA', category: 'unemployment_insurance', coversUnemployment: true, typicalFilingFrequency: 'monthly', sequence: 261 },
    { xmlid: 'hremp.regkind_coida_south_africa', code: 'COIDA_ZA', name: 'COIDA (Compensation for Occupational Injuries — ZA)', countryCode: 'ZA', category: 'workers_compensation', coversWorkInjury: true, typicalRenewalCadence: 'annual', sequence: 262 },
    { xmlid: 'hremp.regkind_skills_dev_levy_south_africa', code: 'SDL_ZA', name: 'Skills Development Levy (ZA)', countryCode: 'ZA', category: 'workplace_welfare', typicalFilingFrequency: 'monthly', sequence: 263 },
    { xmlid: 'hremp.regkind_bee_certificate_za', code: 'BEE_ZA', name: 'B-BBEE Certificate (ZA)', countryCode: 'ZA', category: 'nationalisation_quota', typicalRenewalCadence: 'annual', sequence: 264 },
    { xmlid: 'hremp.regkind_firs_nigeria', code: 'FIRS_NG', name: 'FIRS (Federal Inland Revenue Service — NG)', countryCode: 'NG', countryName: 'Nigeria', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 265 },
    { xmlid: 'hremp.regkind_pencom_nigeria', code: 'PENCOM_NG', name: 'PenCom (National Pension Commission — NG)', countryCode: 'NG', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 10.0, typicalEmployeeRatePercent: 8.0, typicalFilingFrequency: 'monthly', sequence: 266 },
    { xmlid: 'hremp.regkind_nhf_nigeria', code: 'NHF_NG', name: 'NHF (National Housing Fund — NG)', countryCode: 'NG', category: 'workplace_welfare', typicalFilingFrequency: 'monthly', sequence: 267 },
    { xmlid: 'hremp.regkind_itax_kenya', code: 'ITAX_KE', name: 'iTax / KRA PIN (Kenya Revenue Authority)', countryCode: 'KE', countryName: 'Kenya', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 268 },
    { xmlid: 'hremp.regkind_nssf_kenya', code: 'NSSF_KE', name: 'NSSF Kenya (National Social Security Fund)', countryCode: 'KE', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 269 },
    { xmlid: 'hremp.regkind_nhif_kenya', code: 'NHIF_KE', name: 'NHIF Kenya (National Hospital Insurance Fund)', countryCode: 'KE', category: 'health_insurance', coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 270 },
    { xmlid: 'hremp.regkind_ura_uganda', code: 'URA_UG', name: 'URA (Uganda Revenue Authority)', countryCode: 'UG', countryName: 'Uganda', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 271 },
    { xmlid: 'hremp.regkind_nssf_uganda', code: 'NSSF_UG', name: 'NSSF Uganda', countryCode: 'UG', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 272 },
    { xmlid: 'hremp.regkind_gra_ghana', code: 'GRA_GH', name: 'GRA (Ghana Revenue Authority)', countryCode: 'GH', countryName: 'Ghana', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 273 },
    { xmlid: 'hremp.regkind_ssnit_ghana', code: 'SSNIT_GH', name: 'SSNIT (Ghana Social Security)', countryCode: 'GH', category: 'social_security', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 274 },

    // ─────────────────────────────────────────────────────────────
    // Pakistan / Bangladesh / Sri Lanka
    // ─────────────────────────────────────────────────────────────
    { xmlid: 'hremp.regkind_secp_pk', code: 'SECP_PK', name: 'SECP (Securities & Exchange Commission — PK)', countryCode: 'PK', countryName: 'Pakistan', category: 'company_incorporation', typicalFilingFrequency: 'annual', sequence: 280 },
    { xmlid: 'hremp.regkind_eobi_pk', code: 'EOBI_PK', name: 'EOBI (Employees Old-Age Benefits — PK)', countryCode: 'PK', category: 'pension_provident', coversPension: true, typicalFilingFrequency: 'monthly', sequence: 281 },
    { xmlid: 'hremp.regkind_essi_pk', code: 'ESSI_PK', name: 'ESSI / PESSI / SESSI (Social Security — PK)', countryCode: 'PK', category: 'social_security', coversMedical: true, typicalFilingFrequency: 'monthly', sequence: 282 },
    { xmlid: 'hremp.regkind_fbr_pk', code: 'FBR_PK', name: 'FBR (Federal Board of Revenue — PK)', countryCode: 'PK', category: 'tax_authority', coversPayrollTax: true, typicalFilingFrequency: 'monthly', sequence: 283 },
    { xmlid: 'hremp.regkind_nbr_bd', code: 'NBR_BD', name: 'NBR (National Board of Revenue — BD)', countryCode: 'BD', countryName: 'Bangladesh', category: 'tax_authority', typicalFilingFrequency: 'monthly', sequence: 284 },
    { xmlid: 'hremp.regkind_epf_lk', code: 'EPF_LK', name: 'EPF (Employees Provident Fund — LK)', countryCode: 'LK', countryName: 'Sri Lanka', category: 'pension_provident', coversPension: true, typicalEmployerRatePercent: 12.0, typicalEmployeeRatePercent: 8.0, typicalFilingFrequency: 'monthly', sequence: 285 },
    { xmlid: 'hremp.regkind_etf_lk', code: 'ETF_LK', name: 'ETF (Employees Trust Fund — LK)', countryCode: 'LK', category: 'workplace_welfare', typicalEmployerRatePercent: 3.0, typicalFilingFrequency: 'monthly', sequence: 286 },
  ],
}
