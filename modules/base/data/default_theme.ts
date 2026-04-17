import type { DataFile } from '@buildlish/core'

/**
 * Default Buildlish theme — uses brand color #6B21A8 (purple).
 * Seeded as active theme for the first company.
 */
const data: DataFile = {
  model: 'company_themes',
  noupdate: true,
  records: [
    {
      xmlid: 'base.theme_buildlish_default',
      name: 'Buildlish Default',
      companyId: null, // Will be linked to the first company during seeding
      isActive: true,
      mode: 'light',
      logoUrl: '/logo.svg',
      logoDarkUrl: '/logo-white.svg',
      faviconUrl: '/icon.svg',
      logoWidth: 140,
      logoHeight: 36,
      primaryColor: '271 76% 40%',
      primaryForeground: '0 0% 100%',
      fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
      borderRadius: '0.5rem',
      headerHeight: '3rem',
      sidebarWidth: '14rem',
      chartColors: [
        '271 76% 40%',
        '152 56% 39%',
        '38 92% 50%',
        '280 60% 55%',
        '12 76% 56%',
      ],
    },
  ],
}

export default data
