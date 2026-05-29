/**
 * Common global holidays — tenants override per country.
 * Uses iCal RRULE format for recurrence.
 */
export default {
  model: 'ts_holidays',
  noupdate: true,
  records: [
    { xmlid: 'timesheets.hol_new_year',     name: 'New Year\'s Day',  date: '2026-01-01', kind: 'public',    isMandatory: true,  isPaid: true, isRecurring: true,  recurrenceRule: 'FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=1',  description: 'Global civic holiday' },
    { xmlid: 'timesheets.hol_labour',       name: 'Labour Day',       date: '2026-05-01', kind: 'public',    isMandatory: true,  isPaid: true, isRecurring: true,  recurrenceRule: 'FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=1' },
    { xmlid: 'timesheets.hol_xmas',         name: 'Christmas Day',    date: '2026-12-25', kind: 'religious', isMandatory: true,  isPaid: true, isRecurring: true,  recurrenceRule: 'FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=25' },
    { xmlid: 'timesheets.hol_ny_eve',       name: 'New Year\'s Eve',  date: '2026-12-31', kind: 'company',   isMandatory: false, isPaid: true, isRecurring: true,  recurrenceRule: 'FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=31', isHalfDay: true },

    // Saudi Arabia
    { xmlid: 'timesheets.hol_ksa_national', name: 'Saudi National Day', date: '2026-09-23', kind: 'national', countryCode: 'SA', isMandatory: true, isPaid: true, isRecurring: true, recurrenceRule: 'FREQ=YEARLY;BYMONTH=9;BYMONTHDAY=23' },
    { xmlid: 'timesheets.hol_ksa_found',    name: 'Saudi Founding Day', date: '2026-02-22', kind: 'national', countryCode: 'SA', isMandatory: true, isPaid: true, isRecurring: true, recurrenceRule: 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=22' },

    // UAE
    { xmlid: 'timesheets.hol_ae_national',  name: 'UAE National Day', date: '2026-12-02', kind: 'national', countryCode: 'AE', isMandatory: true, isPaid: true, isRecurring: true, recurrenceRule: 'FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=2', endDate: '2026-12-03' },

    // US
    { xmlid: 'timesheets.hol_us_indep',     name: 'Independence Day', date: '2026-07-04', kind: 'national', countryCode: 'US', isMandatory: true, isPaid: true, isRecurring: true, recurrenceRule: 'FREQ=YEARLY;BYMONTH=7;BYMONTHDAY=4' },
    { xmlid: 'timesheets.hol_us_thanks',    name: 'Thanksgiving',     date: '2026-11-26', kind: 'national', countryCode: 'US', isMandatory: true, isPaid: true, isRecurring: true, recurrenceRule: 'FREQ=YEARLY;BYMONTH=11;BYDAY=4TH' },

    // UK
    { xmlid: 'timesheets.hol_gb_boxing',    name: 'Boxing Day',       date: '2026-12-26', kind: 'public',   countryCode: 'GB', isMandatory: true, isPaid: true, isRecurring: true, recurrenceRule: 'FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=26' },
  ],
}
