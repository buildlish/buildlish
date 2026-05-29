/**
 * Built-in stock tracking schemes. Tenants register new ones — e.g.
 * `mac_address`, `container_no`, `license_key` — without core changes.
 */
export default {
  model: 'ops_tracking_types',
  noupdate: true,
  records: [
    { xmlid: 'opsinv.track_none',     code: 'none',         name: 'None',           identifierLabel: '',           cardinality: 'one_to_many', uniquenessScope: 'global', icon: 'circle-slash', sequence: 5,  description: 'No per-unit tracking — quantity only' },
    { xmlid: 'opsinv.track_lot',      code: 'lot',          name: 'Lot / Batch',    identifierLabel: 'Lot number', cardinality: 'one_to_many', uniquenessScope: 'product', icon: 'package-search', sequence: 10, description: 'Many units share one lot number — pharma, food, chemicals' },
    { xmlid: 'opsinv.track_serial',   code: 'serial',       name: 'Serial Number',  identifierLabel: 'Serial #',   validatorRegex: '^[A-Z0-9-]+$',     cardinality: 'one_to_one',  uniquenessScope: 'product', icon: 'fingerprint', sequence: 20, description: 'One unit per serial — generic equipment, instruments' },
    { xmlid: 'opsinv.track_chassis',  code: 'chassis',      name: 'Chassis / VIN',  identifierLabel: 'VIN',        validatorRegex: '^[A-HJ-NPR-Z0-9]{17}$', cardinality: 'one_to_one', uniquenessScope: 'global', icon: 'car', sequence: 30, description: '17-char VIN — automotive industry' },
    { xmlid: 'opsinv.track_imei',     code: 'imei',         name: 'IMEI',           identifierLabel: 'IMEI',       validatorRegex: '^[0-9]{15}$',      cardinality: 'one_to_one',  uniquenessScope: 'global', icon: 'smartphone', sequence: 40, description: '15-digit IMEI — phones, cellular devices' },
    { xmlid: 'opsinv.track_mac',      code: 'mac_address',  name: 'MAC Address',    identifierLabel: 'MAC',        validatorRegex: '^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$', cardinality: 'one_to_one', uniquenessScope: 'global', icon: 'wifi', sequence: 50, description: 'Network hardware addresses' },
    { xmlid: 'opsinv.track_container',code: 'container_no', name: 'Container No.',  identifierLabel: 'Container #',validatorRegex: '^[A-Z]{4}[0-9]{7}$', cardinality: 'one_to_many', uniquenessScope: 'global', icon: 'container', sequence: 60, description: 'ISO 6346 shipping containers' },
    { xmlid: 'opsinv.track_license',  code: 'license_key',  name: 'License Key',    identifierLabel: 'License key',cardinality: 'one_to_one', uniquenessScope: 'tenant', icon: 'key-round', sequence: 70, description: 'Software activation codes' },
  ],
}
