/**
 * Seed public holidays for KSA + US 2026 (current year per the user's locale).
 * Customers should extend with their own.
 */
export default {
  model: 'hr_public_holidays',
  noupdate: true,
  records: [
    // ── Saudi Arabia 2026 ──
    { xmlid: 'hrlv.ph_sa_founding_2026',     name: 'Founding Day',         date: '2026-02-22', countryCode: 'SA', holidayType: 'public',    color: '#10b981' },
    { xmlid: 'hrlv.ph_sa_eid_fitr_2026',     name: 'Eid Al-Fitr',          date: '2026-03-20', endDate: '2026-03-23', countryCode: 'SA', holidayType: 'religious', color: '#f59e0b' },
    { xmlid: 'hrlv.ph_sa_eid_adha_2026',     name: 'Eid Al-Adha',          date: '2026-05-27', endDate: '2026-05-30', countryCode: 'SA', holidayType: 'religious', color: '#f59e0b' },
    { xmlid: 'hrlv.ph_sa_national_2026',     name: 'Saudi National Day',   date: '2026-09-23', countryCode: 'SA', holidayType: 'public',    color: '#10b981' },

    // ── United States 2026 ──
    { xmlid: 'hrlv.ph_us_new_year_2026',     name: "New Year's Day",       date: '2026-01-01', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
    { xmlid: 'hrlv.ph_us_mlk_2026',          name: 'Martin Luther King Jr. Day', date: '2026-01-19', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
    { xmlid: 'hrlv.ph_us_memorial_2026',     name: 'Memorial Day',         date: '2026-05-25', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
    { xmlid: 'hrlv.ph_us_july4_2026',        name: 'Independence Day',     date: '2026-07-04', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
    { xmlid: 'hrlv.ph_us_labor_2026',        name: 'Labor Day',            date: '2026-09-07', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
    { xmlid: 'hrlv.ph_us_thanksgiving_2026', name: 'Thanksgiving',         date: '2026-11-26', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
    { xmlid: 'hrlv.ph_us_christmas_2026',    name: 'Christmas Day',        date: '2026-12-25', countryCode: 'US', holidayType: 'public', color: '#0ea5e9' },
  ],
}
