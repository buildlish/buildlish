/**
 * Common UoMs seeded once per installation. Tenants extend as needed.
 * `factor` is relative to the category's reference UoM (isReference=true).
 */
export default {
  model: 'ops_uoms',
  noupdate: true,
  records: [
    // ── Unit (reference: unit) ──
    { xmlid: 'opsprod.uom_unit',  name: 'Unit',   code: 'unit',  symbol: 'u',   category: 'unit', isReference: true,  factor: 1,  rounding: 1, sequence: 10 },
    { xmlid: 'opsprod.uom_dozen', name: 'Dozen',  code: 'dz',    symbol: 'dz',  category: 'unit', isReference: false, factor: 12, rounding: 1, sequence: 11 },
    { xmlid: 'opsprod.uom_pair',  name: 'Pair',   code: 'pair',  symbol: 'pr',  category: 'unit', isReference: false, factor: 2,  rounding: 1, sequence: 12 },
    { xmlid: 'opsprod.uom_case',  name: 'Case',   code: 'case',  symbol: 'cs',  category: 'unit', isReference: false, factor: 24, rounding: 1, sequence: 13 },
    { xmlid: 'opsprod.uom_pack',  name: 'Pack',   code: 'pack',  symbol: 'pk',  category: 'unit', isReference: false, factor: 6,  rounding: 1, sequence: 14 },

    // ── Weight (reference: kg) ──
    { xmlid: 'opsprod.uom_kg',    name: 'Kilogram', code: 'kg',   symbol: 'kg',  category: 'weight', isReference: true,  factor: 1,        rounding: 0.001, sequence: 20 },
    { xmlid: 'opsprod.uom_g',     name: 'Gram',     code: 'g',    symbol: 'g',   category: 'weight', isReference: false, factor: 0.001,    rounding: 0.001, sequence: 21 },
    { xmlid: 'opsprod.uom_ton',   name: 'Tonne',    code: 't',    symbol: 't',   category: 'weight', isReference: false, factor: 1000,     rounding: 0.001, sequence: 22 },
    { xmlid: 'opsprod.uom_lb',    name: 'Pound',    code: 'lb',   symbol: 'lb',  category: 'weight', isReference: false, factor: 0.453592, rounding: 0.001, sequence: 23 },
    { xmlid: 'opsprod.uom_oz',    name: 'Ounce',    code: 'oz',   symbol: 'oz',  category: 'weight', isReference: false, factor: 0.0283495,rounding: 0.001, sequence: 24 },

    // ── Length (reference: m) ──
    { xmlid: 'opsprod.uom_m',     name: 'Metre',      code: 'm',   symbol: 'm',  category: 'length', isReference: true,  factor: 1,        rounding: 0.001, sequence: 30 },
    { xmlid: 'opsprod.uom_cm',    name: 'Centimetre', code: 'cm',  symbol: 'cm', category: 'length', isReference: false, factor: 0.01,     rounding: 0.01,  sequence: 31 },
    { xmlid: 'opsprod.uom_mm',    name: 'Millimetre', code: 'mm',  symbol: 'mm', category: 'length', isReference: false, factor: 0.001,    rounding: 0.001, sequence: 32 },
    { xmlid: 'opsprod.uom_km',    name: 'Kilometre',  code: 'km',  symbol: 'km', category: 'length', isReference: false, factor: 1000,     rounding: 0.001, sequence: 33 },
    { xmlid: 'opsprod.uom_in',    name: 'Inch',       code: 'in',  symbol: 'in', category: 'length', isReference: false, factor: 0.0254,   rounding: 0.001, sequence: 34 },
    { xmlid: 'opsprod.uom_ft',    name: 'Foot',       code: 'ft',  symbol: 'ft', category: 'length', isReference: false, factor: 0.3048,   rounding: 0.001, sequence: 35 },

    // ── Volume (reference: l) ──
    { xmlid: 'opsprod.uom_l',     name: 'Litre',      code: 'l',   symbol: 'L',  category: 'volume', isReference: true,  factor: 1,        rounding: 0.001, sequence: 40 },
    { xmlid: 'opsprod.uom_ml',    name: 'Millilitre', code: 'ml',  symbol: 'mL', category: 'volume', isReference: false, factor: 0.001,    rounding: 0.001, sequence: 41 },
    { xmlid: 'opsprod.uom_m3',    name: 'Cubic metre',code: 'm3',  symbol: 'm³', category: 'volume', isReference: false, factor: 1000,     rounding: 0.001, sequence: 42 },
    { xmlid: 'opsprod.uom_gal',   name: 'Gallon (US)',code: 'gal', symbol: 'gal',category: 'volume', isReference: false, factor: 3.78541,  rounding: 0.001, sequence: 43 },

    // ── Area (reference: m²) ──
    { xmlid: 'opsprod.uom_m2',    name: 'Square metre',code: 'm2', symbol: 'm²', category: 'area', isReference: true,  factor: 1,         rounding: 0.001, sequence: 50 },
    { xmlid: 'opsprod.uom_cm2',   name: 'Square cm',   code: 'cm2',symbol: 'cm²',category: 'area', isReference: false, factor: 0.0001,    rounding: 0.001, sequence: 51 },
    { xmlid: 'opsprod.uom_ft2',   name: 'Square foot', code: 'ft2',symbol: 'ft²',category: 'area', isReference: false, factor: 0.092903,  rounding: 0.001, sequence: 52 },

    // ── Time (reference: hour) ──
    { xmlid: 'opsprod.uom_hour',  name: 'Hour',     code: 'h',     symbol: 'h',  category: 'time', isReference: true,  factor: 1,         rounding: 0.01,  sequence: 60 },
    { xmlid: 'opsprod.uom_min',   name: 'Minute',   code: 'min',   symbol: 'min',category: 'time', isReference: false, factor: 0.016667,  rounding: 0.01,  sequence: 61 },
    { xmlid: 'opsprod.uom_day',   name: 'Day',      code: 'day',   symbol: 'd',  category: 'time', isReference: false, factor: 24,        rounding: 0.01,  sequence: 62 },
    { xmlid: 'opsprod.uom_week',  name: 'Week',     code: 'week',  symbol: 'wk', category: 'time', isReference: false, factor: 168,       rounding: 0.01,  sequence: 63 },
    { xmlid: 'opsprod.uom_month', name: 'Month',    code: 'month', symbol: 'mo', category: 'time', isReference: false, factor: 730,       rounding: 0.01,  sequence: 64 },
    { xmlid: 'opsprod.uom_year',  name: 'Year',     code: 'year',  symbol: 'yr', category: 'time', isReference: false, factor: 8760,      rounding: 0.01,  sequence: 65 },
  ],
}
