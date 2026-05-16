export default {
  model: 'uoms',
  noupdate: true,
  records: [
    // Unit
    { xmlid: 'products.uom_unit',  name: 'Units',    code: 'unit',  category: 'unit',   factor: 1,     isBase: true,  rounding: 1 },
    { xmlid: 'products.uom_dozen', name: 'Dozens',   code: 'dz',    category: 'unit',   factor: 12,    isBase: false, rounding: 1 },

    // Weight (base: kg)
    { xmlid: 'products.uom_kg',  name: 'Kilograms', code: 'kg',  category: 'weight', factor: 1,      isBase: true,  rounding: 0.001 },
    { xmlid: 'products.uom_g',   name: 'Grams',     code: 'g',   category: 'weight', factor: 0.001,  isBase: false, rounding: 0.001 },
    { xmlid: 'products.uom_ton', name: 'Tons',      code: 't',   category: 'weight', factor: 1000,   isBase: false, rounding: 0.001 },
    { xmlid: 'products.uom_lb',  name: 'Pounds',    code: 'lb',  category: 'weight', factor: 0.453592, isBase: false, rounding: 0.001 },

    // Length (base: m)
    { xmlid: 'products.uom_m',  name: 'Meters',     code: 'm',  category: 'length', factor: 1,    isBase: true,  rounding: 0.001 },
    { xmlid: 'products.uom_cm', name: 'Centimeters',code: 'cm', category: 'length', factor: 0.01, isBase: false, rounding: 0.01  },
    { xmlid: 'products.uom_km', name: 'Kilometers', code: 'km', category: 'length', factor: 1000, isBase: false, rounding: 0.001 },

    // Time (base: hour)
    { xmlid: 'products.uom_hour', name: 'Hours',  code: 'h',   category: 'time', factor: 1,        isBase: true,  rounding: 0.01 },
    { xmlid: 'products.uom_min',  name: 'Minutes',code: 'min', category: 'time', factor: 0.016667, isBase: false, rounding: 0.01 },
    { xmlid: 'products.uom_day',  name: 'Days',   code: 'day', category: 'time', factor: 24,       isBase: false, rounding: 0.01 },
  ],
}
