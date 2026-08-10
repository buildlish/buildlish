import { BaseModel, Model } from '@buildlish/core'

/**
 * MaintEquipmentCategory — hierarchical taxonomy for equipment
 * (Production / CNC / 3-Axis; HVAC / Chiller; Fleet / Truck / Class-8).
 * Drives default maintenance plans and reporting roll-ups.
 */
@Model({ tableName: 'maint_equipment_categories', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MaintEquipmentCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    parentCategoryId: { type: 'uuid', reference: { table: 'maint_equipment_categories', field: 'id', onDelete: 'SET NULL' } },
    domain: {
      type: 'enum', enumName: 'maint_equipment_domain_enum',
      enum: ['production_line', 'machine_tool', 'material_handling', 'utilities', 'hvac', 'electrical', 'plumbing', 'fleet', 'it_hardware', 'office_equipment', 'medical', 'laboratory', 'building', 'safety', 'other'],
      default: 'machine_tool',
    },
    criticality: {
      type: 'enum', enumName: 'maint_equipment_category_criticality_enum',
      enum: ['critical', 'high', 'medium', 'low', 'cosmetic'],
      default: 'medium',
    },
    defaultPmIntervalDays: { type: 'integer' },
    color: { type: 'color' },
    icon: { type: 'string', length: 80 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentCategoryId'] },
    { columns: ['domain', 'isActive'] },
  ]
}
