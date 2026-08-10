/**
 * Built-in currency seed. Subset of ISO 4217 covering the most
 * common storefront targets. Workspaces can add more via the
 * admin; this is just the starter so a fresh install runs.
 */
export const CURRENCIES_SEED = [
  { code: 'USD', name: 'US Dollar',          symbol: '$',  decimalPlaces: 2, format: '%s%v' },
  { code: 'EUR', name: 'Euro',               symbol: '€',  decimalPlaces: 2, format: '%s%v' },
  { code: 'GBP', name: 'Pound sterling',     symbol: '£',  decimalPlaces: 2, format: '%s%v' },
  { code: 'SAR', name: 'Saudi Riyal',        symbol: 'ر.س', decimalPlaces: 2, format: '%v %s' },
  { code: 'AED', name: 'UAE Dirham',         symbol: 'د.إ', decimalPlaces: 2, format: '%v %s' },
  { code: 'EGP', name: 'Egyptian Pound',     symbol: 'ج.م', decimalPlaces: 2, format: '%v %s' },
  { code: 'JPY', name: 'Japanese Yen',       symbol: '¥',  decimalPlaces: 0, format: '%s%v' },
  { code: 'INR', name: 'Indian Rupee',       symbol: '₹',  decimalPlaces: 2, format: '%s%v' },
  { code: 'CNY', name: 'Chinese Yuan',       symbol: '¥',  decimalPlaces: 2, format: '%s%v' },
  { code: 'BHD', name: 'Bahraini Dinar',     symbol: 'BD',  decimalPlaces: 3, format: '%v %s' },
  { code: 'KWD', name: 'Kuwaiti Dinar',      symbol: 'د.ك', decimalPlaces: 3, format: '%v %s' },
  { code: 'CAD', name: 'Canadian Dollar',    symbol: 'C$', decimalPlaces: 2, format: '%s%v' },
  { code: 'AUD', name: 'Australian Dollar',  symbol: 'A$', decimalPlaces: 2, format: '%s%v' },
]
