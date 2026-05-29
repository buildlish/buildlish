/**
 * Common carriers seeded with adapter codes. Configure API credentials
 * per-tenant; integrationType=manual means labels are printed by hand.
 */
export default {
  model: 'ops_carriers',
  noupdate: true,
  records: [
    { xmlid: 'opsship.carrier_internal', code: 'internal_fleet', name: 'Internal Fleet',     integrationType: 'internal_fleet', sequence: 5,  color: '#0ea5e9', description: 'In-house drivers / vans' },
    { xmlid: 'opsship.carrier_dhl',      code: 'dhl_express',    name: 'DHL Express',        integrationType: 'api',            apiBaseUrl: 'https://api-eu.dhl.com', trackingUrlTemplate: 'https://www.dhl.com/track?id={tracking_number}', sequence: 10, color: '#ffcc00', description: 'DHL Express Worldwide' },
    { xmlid: 'opsship.carrier_fedex',    code: 'fedex',          name: 'FedEx',              integrationType: 'api',            apiBaseUrl: 'https://apis.fedex.com', trackingUrlTemplate: 'https://www.fedex.com/fedextrack/?trknbr={tracking_number}', sequence: 11, color: '#4d148c', description: 'FedEx Express + Ground' },
    { xmlid: 'opsship.carrier_ups',      code: 'ups',            name: 'UPS',                integrationType: 'api',            apiBaseUrl: 'https://onlinetools.ups.com', trackingUrlTemplate: 'https://www.ups.com/track?tracknum={tracking_number}', sequence: 12, color: '#351c15', description: 'United Parcel Service' },
    { xmlid: 'opsship.carrier_usps',     code: 'usps',           name: 'USPS',               integrationType: 'api',            apiBaseUrl: 'https://secure.shippingapis.com', trackingUrlTemplate: 'https://tools.usps.com/go/TrackConfirmAction?qtc_tLabels1={tracking_number}', sequence: 13, color: '#004b87', description: 'US Postal Service' },
    { xmlid: 'opsship.carrier_aramex',   code: 'aramex',         name: 'Aramex',             integrationType: 'api',            apiBaseUrl: 'https://ws.aramex.net', trackingUrlTemplate: 'https://www.aramex.com/track/results?ShipmentNumber={tracking_number}', sequence: 14, color: '#e02020', description: 'MENA / GCC delivery' },
    { xmlid: 'opsship.carrier_smsa',     code: 'smsa',           name: 'SMSA Express',       integrationType: 'api',            trackingUrlTemplate: 'https://www.smsaexpress.com/track?awb={tracking_number}', sequence: 15, color: '#f59e0b', description: 'Saudi Arabia domestic + GCC' },
    { xmlid: 'opsship.carrier_naqel',    code: 'naqel',          name: 'Naqel Express',      integrationType: 'api',            trackingUrlTemplate: 'https://www.naqelexpress.com/en/Tracking?id={tracking_number}', sequence: 16, color: '#10b981', description: 'KSA + UAE' },
    { xmlid: 'opsship.carrier_royal',    code: 'royal_mail',     name: 'Royal Mail',         integrationType: 'api',            trackingUrlTemplate: 'https://www.royalmail.com/track-your-item#{tracking_number}', sequence: 17, color: '#d50032', description: 'UK national post' },
    { xmlid: 'opsship.carrier_dpd',      code: 'dpd',            name: 'DPD',                integrationType: 'api',            trackingUrlTemplate: 'https://track.dpd.de/parcelstatus?query={tracking_number}', sequence: 18, color: '#dc0032', description: 'European parcels' },
    { xmlid: 'opsship.carrier_manual',   code: 'manual',         name: 'Manual / Other',     integrationType: 'manual',         sequence: 99, description: 'Print labels by hand, enter tracking manually' },
  ],
}
