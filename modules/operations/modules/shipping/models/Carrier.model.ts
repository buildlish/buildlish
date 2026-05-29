import { BaseModel, Model } from '@buildlish/core'

/**
 * Carrier — the shipping company (DHL, FedEx, Aramex, SMSA, internal fleet).
 * Adapter code lives in `src/adapters/{code}.ts` and is loaded by name —
 * the manifest is data, the adapter is code.
 */
@Model({
  tableName: 'ops_carriers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Carrier extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },     // adapter key: 'dhl', 'aramex'
    description: { type: 'text' },

    integrationType: {
      type: 'enum',
      enumName: 'ops_carrier_integration_enum',
      enum: ['api', 'manual', 'internal_fleet'],
      default: 'api',
    },

    apiBaseUrl: { type: 'string', length: 500 },
    apiCredentials: { type: 'password' },                                   // encrypted

    trackingUrlTemplate: { type: 'string', length: 500 },                   // 'https://.../track/{tracking_no}'
    labelFormats: { type: 'jsonb' },                                        // ['PDF', 'ZPL', 'PNG']

    supportedCountries: { type: 'jsonb' },
    serviceLevels: { type: 'jsonb' },                                       // [{code, name, etaDays}]

    iconUrl: { type: 'string', length: 500 },
    color: { type: 'string', length: 20 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
  ]
}
