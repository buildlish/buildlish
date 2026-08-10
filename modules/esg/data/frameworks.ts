import type { DataFile } from '@buildlish/core'

/**
 * Common ESG reporting frameworks / disclosure standards, seeded as
 * configuration data so indicators and reports can map to them out of
 * the box. companyId is left null — the seed engine links multi-tenant
 * config to the first company.
 */
const data: DataFile = {
  model: 'esg_frameworks',
  noupdate: false,
  records: [
    {
      xmlid: 'esg.fw_gri',
      name: 'GRI',
      code: 'GRI',
      fullName: 'Global Reporting Initiative Standards',
      pillar: 'cross_cutting',
      website: 'https://www.globalreporting.org',
      isActive: true,
      companyId: null,
    },
    {
      xmlid: 'esg.fw_sasb',
      name: 'SASB',
      code: 'SASB',
      fullName: 'Sustainability Accounting Standards Board',
      pillar: 'cross_cutting',
      website: 'https://sasb.ifrs.org',
      isActive: true,
      companyId: null,
    },
    {
      xmlid: 'esg.fw_tcfd',
      name: 'TCFD',
      code: 'TCFD',
      fullName: 'Task Force on Climate-related Financial Disclosures',
      pillar: 'environmental',
      website: 'https://www.fsb-tcfd.org',
      isActive: true,
      companyId: null,
    },
    {
      xmlid: 'esg.fw_esrs',
      name: 'CSRD / ESRS',
      code: 'ESRS',
      fullName: 'European Sustainability Reporting Standards (CSRD)',
      pillar: 'cross_cutting',
      website: 'https://www.efrag.org',
      isActive: true,
      companyId: null,
    },
    {
      xmlid: 'esg.fw_cdp',
      name: 'CDP',
      code: 'CDP',
      fullName: 'Carbon Disclosure Project',
      pillar: 'environmental',
      website: 'https://www.cdp.net',
      isActive: true,
      companyId: null,
    },
    {
      xmlid: 'esg.fw_issb',
      name: 'ISSB',
      code: 'ISSB',
      fullName: 'IFRS Sustainability Disclosure Standards (S1/S2)',
      pillar: 'cross_cutting',
      website: 'https://www.ifrs.org/groups/international-sustainability-standards-board',
      isActive: true,
      companyId: null,
    },
    {
      xmlid: 'esg.fw_sdg',
      name: 'UN SDGs',
      code: 'SDG',
      fullName: 'United Nations Sustainable Development Goals',
      pillar: 'cross_cutting',
      website: 'https://sdgs.un.org/goals',
      isActive: true,
      companyId: null,
    },
  ],
}

export default data
