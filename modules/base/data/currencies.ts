export const currencies = [
  // ── Major World Currencies ──
  { code: 'USD', isoNumber: '840', name: 'US Dollar', symbol: '$', nativeSymbol: '$', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', isDefault: true, countries: ['US'] },
  { code: 'EUR', isoNumber: '978', name: 'Euro', symbol: '\u20AC', nativeSymbol: '\u20AC', minorUnit: 'Cent', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'FI', 'IE', 'PT', 'GR'] },
  { code: 'GBP', isoNumber: '826', name: 'British Pound', symbol: '\u00A3', nativeSymbol: '\u00A3', minorUnit: 'Penny', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['GB'] },
  { code: 'JPY', isoNumber: '392', name: 'Japanese Yen', symbol: '\u00A5', nativeSymbol: '\uFFE5', minorUnit: '', decimals: 0, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['JP'] },
  { code: 'CNY', isoNumber: '156', name: 'Chinese Yuan', symbol: '\u00A5', nativeSymbol: '\u5143', minorUnit: 'Fen', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['CN'] },
  { code: 'CHF', isoNumber: '756', name: 'Swiss Franc', symbol: 'CHF', nativeSymbol: 'CHF', minorUnit: 'Rappen', decimals: 2, decimalSeparator: '.', thousandsSeparator: "'", symbolPosition: 'before', countries: ['CH'] },
  { code: 'CAD', isoNumber: '124', name: 'Canadian Dollar', symbol: 'CA$', nativeSymbol: '$', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['CA'] },
  { code: 'AUD', isoNumber: '036', name: 'Australian Dollar', symbol: 'A$', nativeSymbol: '$', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['AU'] },

  // ── Middle East ──
  { code: 'SAR', isoNumber: '682', name: 'Saudi Riyal', symbol: 'SAR', nativeSymbol: '\u0631.\u0633', minorUnit: 'Halala', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['SA'] },
  { code: 'AED', isoNumber: '784', name: 'UAE Dirham', symbol: 'AED', nativeSymbol: '\u062F.\u0625', minorUnit: 'Fils', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['AE'] },
  { code: 'QAR', isoNumber: '634', name: 'Qatari Riyal', symbol: 'QAR', nativeSymbol: '\u0631.\u0642', minorUnit: 'Dirham', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['QA'] },
  { code: 'KWD', isoNumber: '414', name: 'Kuwaiti Dinar', symbol: 'KWD', nativeSymbol: '\u062F.\u0643', minorUnit: 'Fils', decimals: 3, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['KW'] },
  { code: 'BHD', isoNumber: '048', name: 'Bahraini Dinar', symbol: 'BHD', nativeSymbol: '\u062F.\u0628', minorUnit: 'Fils', decimals: 3, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['BH'] },
  { code: 'OMR', isoNumber: '512', name: 'Omani Rial', symbol: 'OMR', nativeSymbol: '\u0631.\u0639', minorUnit: 'Baisa', decimals: 3, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['OM'] },
  { code: 'JOD', isoNumber: '400', name: 'Jordanian Dinar', symbol: 'JOD', nativeSymbol: '\u062F.\u0627', minorUnit: 'Fils', decimals: 3, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['JO'] },
  { code: 'ILS', isoNumber: '376', name: 'Israeli Shekel', symbol: '\u20AA', nativeSymbol: '\u20AA', minorUnit: 'Agora', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['IL'] },
  { code: 'EGP', isoNumber: '818', name: 'Egyptian Pound', symbol: 'E\u00A3', nativeSymbol: '\u062C.\u0645', minorUnit: 'Piastre', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['EG'] },
  { code: 'LBP', isoNumber: '422', name: 'Lebanese Pound', symbol: 'LBP', nativeSymbol: '\u0644.\u0644', minorUnit: 'Piastre', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['LB'] },
  { code: 'IQD', isoNumber: '368', name: 'Iraqi Dinar', symbol: 'IQD', nativeSymbol: '\u062F.\u0639', minorUnit: 'Fils', decimals: 3, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['IQ'] },
  { code: 'IRR', isoNumber: '364', name: 'Iranian Rial', symbol: 'IRR', nativeSymbol: '\uFDFC', minorUnit: '', decimals: 0, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['IR'] },
  { code: 'TRY', isoNumber: '949', name: 'Turkish Lira', symbol: '\u20BA', nativeSymbol: '\u20BA', minorUnit: 'Kurus', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['TR'] },

  // ── Asian Currencies ──
  { code: 'INR', isoNumber: '356', name: 'Indian Rupee', symbol: '\u20B9', nativeSymbol: '\u20B9', minorUnit: 'Paisa', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['IN'] },
  { code: 'KRW', isoNumber: '410', name: 'South Korean Won', symbol: '\u20A9', nativeSymbol: '\u20A9', minorUnit: '', decimals: 0, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['KR'] },
  { code: 'SGD', isoNumber: '702', name: 'Singapore Dollar', symbol: 'S$', nativeSymbol: '$', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['SG'] },
  { code: 'HKD', isoNumber: '344', name: 'Hong Kong Dollar', symbol: 'HK$', nativeSymbol: '$', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['HK'] },
  { code: 'TWD', isoNumber: '901', name: 'Taiwan Dollar', symbol: 'NT$', nativeSymbol: 'NT$', minorUnit: '', decimals: 0, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['TW'] },
  { code: 'THB', isoNumber: '764', name: 'Thai Baht', symbol: '\u0E3F', nativeSymbol: '\u0E3F', minorUnit: 'Satang', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['TH'] },
  { code: 'MYR', isoNumber: '458', name: 'Malaysian Ringgit', symbol: 'RM', nativeSymbol: 'RM', minorUnit: 'Sen', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['MY'] },
  { code: 'IDR', isoNumber: '360', name: 'Indonesian Rupiah', symbol: 'Rp', nativeSymbol: 'Rp', minorUnit: '', decimals: 0, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['ID'] },
  { code: 'PHP', isoNumber: '608', name: 'Philippine Peso', symbol: '\u20B1', nativeSymbol: '\u20B1', minorUnit: 'Centavo', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['PH'] },
  { code: 'VND', isoNumber: '704', name: 'Vietnamese Dong', symbol: '\u20AB', nativeSymbol: '\u20AB', minorUnit: '', decimals: 0, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'after', countries: ['VN'] },
  { code: 'PKR', isoNumber: '586', name: 'Pakistani Rupee', symbol: 'Rs', nativeSymbol: '\u20A8', minorUnit: 'Paisa', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['PK'] },
  { code: 'BDT', isoNumber: '050', name: 'Bangladeshi Taka', symbol: '\u09F3', nativeSymbol: '\u09F3', minorUnit: 'Poisha', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['BD'] },

  // ── European (non-EUR) ──
  { code: 'SEK', isoNumber: '752', name: 'Swedish Krona', symbol: 'kr', nativeSymbol: 'kr', minorUnit: 'Ore', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['SE'] },
  { code: 'NOK', isoNumber: '578', name: 'Norwegian Krone', symbol: 'kr', nativeSymbol: 'kr', minorUnit: 'Ore', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['NO'] },
  { code: 'DKK', isoNumber: '208', name: 'Danish Krone', symbol: 'kr', nativeSymbol: 'kr', minorUnit: 'Ore', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'after', countries: ['DK'] },
  { code: 'PLN', isoNumber: '985', name: 'Polish Zloty', symbol: 'z\u0142', nativeSymbol: 'z\u0142', minorUnit: 'Grosz', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['PL'] },
  { code: 'CZK', isoNumber: '203', name: 'Czech Koruna', symbol: 'K\u010D', nativeSymbol: 'K\u010D', minorUnit: 'Haler', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['CZ'] },
  { code: 'HUF', isoNumber: '348', name: 'Hungarian Forint', symbol: 'Ft', nativeSymbol: 'Ft', minorUnit: '', decimals: 0, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['HU'] },
  { code: 'RON', isoNumber: '946', name: 'Romanian Leu', symbol: 'lei', nativeSymbol: 'lei', minorUnit: 'Ban', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'after', countries: ['RO'] },
  { code: 'RUB', isoNumber: '643', name: 'Russian Ruble', symbol: '\u20BD', nativeSymbol: '\u20BD', minorUnit: 'Kopek', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['RU'] },
  { code: 'UAH', isoNumber: '980', name: 'Ukrainian Hryvnia', symbol: '\u20B4', nativeSymbol: '\u20B4', minorUnit: 'Kopiyka', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'after', countries: ['UA'] },

  // ── Americas (non-USD) ──
  { code: 'BRL', isoNumber: '986', name: 'Brazilian Real', symbol: 'R$', nativeSymbol: 'R$', minorUnit: 'Centavo', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['BR'] },
  { code: 'MXN', isoNumber: '484', name: 'Mexican Peso', symbol: 'MX$', nativeSymbol: '$', minorUnit: 'Centavo', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['MX'] },
  { code: 'ARS', isoNumber: '032', name: 'Argentine Peso', symbol: 'AR$', nativeSymbol: '$', minorUnit: 'Centavo', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['AR'] },
  { code: 'COP', isoNumber: '170', name: 'Colombian Peso', symbol: 'CO$', nativeSymbol: '$', minorUnit: 'Centavo', decimals: 2, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['CO'] },
  { code: 'CLP', isoNumber: '152', name: 'Chilean Peso', symbol: 'CL$', nativeSymbol: '$', minorUnit: '', decimals: 0, decimalSeparator: ',', thousandsSeparator: '.', symbolPosition: 'before', countries: ['CL'] },

  // ── African Currencies ──
  { code: 'ZAR', isoNumber: '710', name: 'South African Rand', symbol: 'R', nativeSymbol: 'R', minorUnit: 'Cent', decimals: 2, decimalSeparator: ',', thousandsSeparator: ' ', symbolPosition: 'before', countries: ['ZA'] },
  { code: 'NGN', isoNumber: '566', name: 'Nigerian Naira', symbol: '\u20A6', nativeSymbol: '\u20A6', minorUnit: 'Kobo', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['NG'] },
  { code: 'KES', isoNumber: '404', name: 'Kenyan Shilling', symbol: 'KSh', nativeSymbol: 'KSh', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['KE'] },
  { code: 'MAD', isoNumber: '504', name: 'Moroccan Dirham', symbol: 'MAD', nativeSymbol: '\u062F.\u0645', minorUnit: 'Centime', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'after', countries: ['MA'] },

  // ── Oceania ──
  { code: 'NZD', isoNumber: '554', name: 'New Zealand Dollar', symbol: 'NZ$', nativeSymbol: '$', minorUnit: 'Cent', decimals: 2, decimalSeparator: '.', thousandsSeparator: ',', symbolPosition: 'before', countries: ['NZ'] },
]
