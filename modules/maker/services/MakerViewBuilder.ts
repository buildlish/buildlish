import { logger } from '@buildlish/core'

/**
 * MakerViewBuilder — Helper to auto-generate view definitions from model schema.
 */
export class MakerViewBuilder {
  /**
   * Generate a list view definition from a model schema.
   */
  static generateListView(modelName: string, tableName: string, schema: Record<string, any>, moduleCode = 'maker'): any {
    const viewId = `${modelName.toLowerCase()}.list`
    const fields: Record<string, any> = {}
    const displayFields: string[] = []

    for (const [fieldName, fieldDef] of Object.entries(schema)) {
      // Skip system/internal fields
      if (['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy'].includes(fieldName)) continue
      if (fieldDef.primary) continue

      const viewField: any = {
        type: this.mapFieldType(fieldDef),
        string: this.generateLabel(fieldName),
      }

      if (fieldDef.enum) {
        viewField.selection = fieldDef.enum.map((v: string) => [v, this.titleCase(v)])
      }

      if (fieldDef.reference) {
        viewField.type = 'many2one'
        viewField.relation = fieldDef.reference.table
      }

      fields[fieldName] = viewField

      // Include first 8 non-system fields in list
      if (displayFields.length < 8) {
        displayFields.push(fieldName)
      }
    }

    return {
      id: viewId,
      name: this.titleCase(modelName),
      model: modelName,
      type: 'list',
      module: moduleCode,
      is_default: true,
      definition: {
        id: viewId,
        name: this.titleCase(modelName),
        type: 'list',
        model: modelName,
        search: true,
        create: true,
        edit: true,
        delete: true,
        fields: Object.fromEntries(
          displayFields.map(f => [f, fields[f]])
        ),
      },
    }
  }

  /**
   * Generate a form view definition from a model schema.
   */
  static generateFormView(modelName: string, tableName: string, schema: Record<string, any>, moduleCode = 'maker'): any {
    const viewId = `${modelName.toLowerCase()}.form`
    const fields: Record<string, any> = {}
    const headerFields: string[] = []
    const detailFields: string[] = []

    for (const [fieldName, fieldDef] of Object.entries(schema)) {
      if (['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy'].includes(fieldName)) continue
      if (fieldDef.primary) continue

      const viewField: any = {
        type: this.mapFieldType(fieldDef),
        string: this.generateLabel(fieldName),
      }

      if (fieldDef.required) viewField.required = true

      if (fieldDef.enum) {
        viewField.selection = fieldDef.enum.map((v: string) => [v, this.titleCase(v)])
      }

      if (fieldDef.reference) {
        viewField.type = 'many2one'
        viewField.relation = fieldDef.reference.table
      }

      fields[fieldName] = viewField

      // First 6 fields go in header, rest in detail tab
      if (headerFields.length < 6) {
        headerFields.push(fieldName)
      } else {
        detailFields.push(fieldName)
      }
    }

    const definition: any = {
      id: viewId,
      name: this.titleCase(modelName),
      type: 'form',
      model: modelName,
      edit: true,
      fields,
      layout: {
        header: [
          { columns: 2, fields: headerFields },
        ],
      },
    }

    // Add a details tab if there are extra fields
    if (detailFields.length > 0) {
      definition.layout.tabs = [
        {
          name: 'Details',
          groups: [{ columns: 2, fields: detailFields }],
        },
      ]
    }

    return {
      id: viewId,
      name: this.titleCase(modelName),
      model: modelName,
      type: 'form',
      module: moduleCode,
      is_default: true,
      definition,
    }
  }

  private static mapFieldType(fieldDef: any): string {
    if (fieldDef.reference) return 'many2one'
    if (fieldDef.enum) return 'selection'
    const type = fieldDef.type || 'string'
    const map: Record<string, string> = {
      'uuid': 'string',
      'timestamptz': 'datetime',
      'timestamp': 'datetime',
      'jsonb': 'json',
      'relation': 'many2one',
      'decimal': 'float',
      'numeric': 'float',
      'real': 'float',
      'double': 'float',
      'bigint': 'integer',
      'smallint': 'integer',
      'serial': 'integer',
      'varchar': 'string',
      'char': 'string',
    }
    return map[type] || type
  }

  private static generateLabel(fieldName: string): string {
    return fieldName
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/Id$/, '')
      .trim()
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  }

  private static titleCase(str: string): string {
    return str
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/^./, s => s.toUpperCase())
      .trim()
  }
}
