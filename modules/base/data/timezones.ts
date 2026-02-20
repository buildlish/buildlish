export const timezones = [
  // ── UTC ──
  { name: 'UTC', label: '(UTC+00:00) Coordinated Universal Time', utcOffset: '+00:00', offsetMinutes: 0, region: 'UTC', countryCode: '', isDefault: true },

  // ── Americas ──
  { name: 'Pacific/Honolulu', label: '(UTC-10:00) Hawaii', utcOffset: '-10:00', offsetMinutes: -600, region: 'Americas', countryCode: 'US' },
  { name: 'America/Anchorage', label: '(UTC-09:00) Alaska', utcOffset: '-09:00', offsetMinutes: -540, region: 'Americas', countryCode: 'US' },
  { name: 'America/Los_Angeles', label: '(UTC-08:00) Pacific Time (US & Canada)', utcOffset: '-08:00', offsetMinutes: -480, region: 'Americas', countryCode: 'US' },
  { name: 'America/Denver', label: '(UTC-07:00) Mountain Time (US & Canada)', utcOffset: '-07:00', offsetMinutes: -420, region: 'Americas', countryCode: 'US' },
  { name: 'America/Phoenix', label: '(UTC-07:00) Arizona', utcOffset: '-07:00', offsetMinutes: -420, region: 'Americas', countryCode: 'US' },
  { name: 'America/Chicago', label: '(UTC-06:00) Central Time (US & Canada)', utcOffset: '-06:00', offsetMinutes: -360, region: 'Americas', countryCode: 'US' },
  { name: 'America/Mexico_City', label: '(UTC-06:00) Mexico City', utcOffset: '-06:00', offsetMinutes: -360, region: 'Americas', countryCode: 'MX' },
  { name: 'America/New_York', label: '(UTC-05:00) Eastern Time (US & Canada)', utcOffset: '-05:00', offsetMinutes: -300, region: 'Americas', countryCode: 'US' },
  { name: 'America/Bogota', label: '(UTC-05:00) Bogota, Lima, Quito', utcOffset: '-05:00', offsetMinutes: -300, region: 'Americas', countryCode: 'CO' },
  { name: 'America/Caracas', label: '(UTC-04:00) Caracas', utcOffset: '-04:00', offsetMinutes: -240, region: 'Americas', countryCode: 'VE' },
  { name: 'America/Halifax', label: '(UTC-04:00) Atlantic Time (Canada)', utcOffset: '-04:00', offsetMinutes: -240, region: 'Americas', countryCode: 'CA' },
  { name: 'America/Santiago', label: '(UTC-04:00) Santiago', utcOffset: '-04:00', offsetMinutes: -240, region: 'Americas', countryCode: 'CL' },
  { name: 'America/St_Johns', label: '(UTC-03:30) Newfoundland', utcOffset: '-03:30', offsetMinutes: -210, region: 'Americas', countryCode: 'CA' },
  { name: 'America/Sao_Paulo', label: '(UTC-03:00) Brasilia', utcOffset: '-03:00', offsetMinutes: -180, region: 'Americas', countryCode: 'BR' },
  { name: 'America/Argentina/Buenos_Aires', label: '(UTC-03:00) Buenos Aires', utcOffset: '-03:00', offsetMinutes: -180, region: 'Americas', countryCode: 'AR' },

  // ── Europe ──
  { name: 'Atlantic/Reykjavik', label: '(UTC+00:00) Reykjavik', utcOffset: '+00:00', offsetMinutes: 0, region: 'Europe', countryCode: 'IS' },
  { name: 'Europe/London', label: '(UTC+00:00) London, Dublin, Lisbon', utcOffset: '+00:00', offsetMinutes: 0, region: 'Europe', countryCode: 'GB' },
  { name: 'Europe/Paris', label: '(UTC+01:00) Paris, Berlin, Rome, Madrid', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'FR' },
  { name: 'Europe/Berlin', label: '(UTC+01:00) Berlin, Frankfurt', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'DE' },
  { name: 'Europe/Amsterdam', label: '(UTC+01:00) Amsterdam, Brussels', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'NL' },
  { name: 'Europe/Rome', label: '(UTC+01:00) Rome, Milan', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'IT' },
  { name: 'Europe/Madrid', label: '(UTC+01:00) Madrid, Barcelona', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'ES' },
  { name: 'Europe/Warsaw', label: '(UTC+01:00) Warsaw', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'PL' },
  { name: 'Europe/Zurich', label: '(UTC+01:00) Zurich, Bern', utcOffset: '+01:00', offsetMinutes: 60, region: 'Europe', countryCode: 'CH' },
  { name: 'Europe/Athens', label: '(UTC+02:00) Athens', utcOffset: '+02:00', offsetMinutes: 120, region: 'Europe', countryCode: 'GR' },
  { name: 'Europe/Bucharest', label: '(UTC+02:00) Bucharest', utcOffset: '+02:00', offsetMinutes: 120, region: 'Europe', countryCode: 'RO' },
  { name: 'Europe/Helsinki', label: '(UTC+02:00) Helsinki', utcOffset: '+02:00', offsetMinutes: 120, region: 'Europe', countryCode: 'FI' },
  { name: 'Europe/Istanbul', label: '(UTC+03:00) Istanbul', utcOffset: '+03:00', offsetMinutes: 180, region: 'Europe', countryCode: 'TR' },
  { name: 'Europe/Moscow', label: '(UTC+03:00) Moscow, St. Petersburg', utcOffset: '+03:00', offsetMinutes: 180, region: 'Europe', countryCode: 'RU' },

  // ── Africa ──
  { name: 'Africa/Cairo', label: '(UTC+02:00) Cairo', utcOffset: '+02:00', offsetMinutes: 120, region: 'Africa', countryCode: 'EG' },
  { name: 'Africa/Lagos', label: '(UTC+01:00) Lagos, West Africa', utcOffset: '+01:00', offsetMinutes: 60, region: 'Africa', countryCode: 'NG' },
  { name: 'Africa/Johannesburg', label: '(UTC+02:00) Johannesburg, Pretoria', utcOffset: '+02:00', offsetMinutes: 120, region: 'Africa', countryCode: 'ZA' },
  { name: 'Africa/Nairobi', label: '(UTC+03:00) Nairobi, East Africa', utcOffset: '+03:00', offsetMinutes: 180, region: 'Africa', countryCode: 'KE' },
  { name: 'Africa/Casablanca', label: '(UTC+01:00) Casablanca', utcOffset: '+01:00', offsetMinutes: 60, region: 'Africa', countryCode: 'MA' },

  // ── Middle East ──
  { name: 'Asia/Beirut', label: '(UTC+02:00) Beirut', utcOffset: '+02:00', offsetMinutes: 120, region: 'Middle East', countryCode: 'LB' },
  { name: 'Asia/Jerusalem', label: '(UTC+02:00) Jerusalem', utcOffset: '+02:00', offsetMinutes: 120, region: 'Middle East', countryCode: 'IL' },
  { name: 'Asia/Baghdad', label: '(UTC+03:00) Baghdad', utcOffset: '+03:00', offsetMinutes: 180, region: 'Middle East', countryCode: 'IQ' },
  { name: 'Asia/Riyadh', label: '(UTC+03:00) Riyadh, Kuwait', utcOffset: '+03:00', offsetMinutes: 180, region: 'Middle East', countryCode: 'SA' },
  { name: 'Asia/Tehran', label: '(UTC+03:30) Tehran', utcOffset: '+03:30', offsetMinutes: 210, region: 'Middle East', countryCode: 'IR' },
  { name: 'Asia/Dubai', label: '(UTC+04:00) Dubai, Abu Dhabi, Muscat', utcOffset: '+04:00', offsetMinutes: 240, region: 'Middle East', countryCode: 'AE' },

  // ── Asia ──
  { name: 'Asia/Kabul', label: '(UTC+04:30) Kabul', utcOffset: '+04:30', offsetMinutes: 270, region: 'Asia', countryCode: 'AF' },
  { name: 'Asia/Karachi', label: '(UTC+05:00) Karachi, Islamabad', utcOffset: '+05:00', offsetMinutes: 300, region: 'Asia', countryCode: 'PK' },
  { name: 'Asia/Kolkata', label: '(UTC+05:30) Mumbai, Kolkata, New Delhi', utcOffset: '+05:30', offsetMinutes: 330, region: 'Asia', countryCode: 'IN' },
  { name: 'Asia/Kathmandu', label: '(UTC+05:45) Kathmandu', utcOffset: '+05:45', offsetMinutes: 345, region: 'Asia', countryCode: 'NP' },
  { name: 'Asia/Dhaka', label: '(UTC+06:00) Dhaka', utcOffset: '+06:00', offsetMinutes: 360, region: 'Asia', countryCode: 'BD' },
  { name: 'Asia/Almaty', label: '(UTC+06:00) Almaty', utcOffset: '+06:00', offsetMinutes: 360, region: 'Asia', countryCode: 'KZ' },
  { name: 'Asia/Yangon', label: '(UTC+06:30) Yangon', utcOffset: '+06:30', offsetMinutes: 390, region: 'Asia', countryCode: 'MM' },
  { name: 'Asia/Bangkok', label: '(UTC+07:00) Bangkok, Hanoi, Jakarta', utcOffset: '+07:00', offsetMinutes: 420, region: 'Asia', countryCode: 'TH' },
  { name: 'Asia/Ho_Chi_Minh', label: '(UTC+07:00) Ho Chi Minh City', utcOffset: '+07:00', offsetMinutes: 420, region: 'Asia', countryCode: 'VN' },
  { name: 'Asia/Shanghai', label: '(UTC+08:00) Beijing, Shanghai', utcOffset: '+08:00', offsetMinutes: 480, region: 'Asia', countryCode: 'CN' },
  { name: 'Asia/Hong_Kong', label: '(UTC+08:00) Hong Kong', utcOffset: '+08:00', offsetMinutes: 480, region: 'Asia', countryCode: 'HK' },
  { name: 'Asia/Singapore', label: '(UTC+08:00) Singapore, Kuala Lumpur', utcOffset: '+08:00', offsetMinutes: 480, region: 'Asia', countryCode: 'SG' },
  { name: 'Asia/Taipei', label: '(UTC+08:00) Taipei', utcOffset: '+08:00', offsetMinutes: 480, region: 'Asia', countryCode: 'TW' },
  { name: 'Asia/Manila', label: '(UTC+08:00) Manila', utcOffset: '+08:00', offsetMinutes: 480, region: 'Asia', countryCode: 'PH' },
  { name: 'Asia/Seoul', label: '(UTC+09:00) Seoul', utcOffset: '+09:00', offsetMinutes: 540, region: 'Asia', countryCode: 'KR' },
  { name: 'Asia/Tokyo', label: '(UTC+09:00) Tokyo, Osaka', utcOffset: '+09:00', offsetMinutes: 540, region: 'Asia', countryCode: 'JP' },

  // ── Oceania ──
  { name: 'Australia/Perth', label: '(UTC+08:00) Perth', utcOffset: '+08:00', offsetMinutes: 480, region: 'Oceania', countryCode: 'AU' },
  { name: 'Australia/Adelaide', label: '(UTC+09:30) Adelaide', utcOffset: '+09:30', offsetMinutes: 570, region: 'Oceania', countryCode: 'AU' },
  { name: 'Australia/Sydney', label: '(UTC+10:00) Sydney, Melbourne', utcOffset: '+10:00', offsetMinutes: 600, region: 'Oceania', countryCode: 'AU' },
  { name: 'Australia/Brisbane', label: '(UTC+10:00) Brisbane', utcOffset: '+10:00', offsetMinutes: 600, region: 'Oceania', countryCode: 'AU' },
  { name: 'Pacific/Auckland', label: '(UTC+12:00) Auckland, Wellington', utcOffset: '+12:00', offsetMinutes: 720, region: 'Oceania', countryCode: 'NZ' },
  { name: 'Pacific/Fiji', label: '(UTC+12:00) Fiji', utcOffset: '+12:00', offsetMinutes: 720, region: 'Oceania', countryCode: 'FJ' },
]
