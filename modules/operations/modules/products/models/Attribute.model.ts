import { BaseModel, Model } from '@buildlish/core'

/**
 * Attribute — a named, typed property a product can have.
 *
 * The crucial design difference from Odoo's `product.attribute`: we make
 * the VALUE TYPE first-class. Odoo only knows "text" + "select"; we
 * support color (hex + name), swatch (color + image), image, number with
 * UoM, date, range, and relation (FK to any model).
 *
 * Example attributes:
 *
 *   { code: 'color',          valueType: 'color',    displayWidget: 'swatch' }
 *   { code: 'size_apparel',   valueType: 'select',   displayWidget: 'pill' }
 *   { code: 'size_shoe',      valueType: 'number',   uomCode: 'EU', displayWidget: 'input' }
 *   { code: 'fabric',         valueType: 'image',    displayWidget: 'swatch' }
 *   { code: 'engine_cc',      valueType: 'number',   uomCode: 'cc' }
 *   { code: 'fuel_type',      valueType: 'select' }
 *   { code: 'chassis_no',     valueType: 'text',     perInstance: true }
 *   { code: 'release_date',   valueType: 'date' }
 *   { code: 'brand',          valueType: 'relation', relationModel: 'contacts' }
 */
@Model({
  tableName: 'ops_attributes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Attribute extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    categoryId: {
      type: 'uuid',
      reference: { table: 'ops_attribute_categories', field: 'id', onDelete: 'SET NULL' },
    },

    // Value type — drives validation, storage, and the default UI widget.
    //
    // Single-value:   text, rich_text, number, integer, percentage, currency,
    //                 boolean, date, datetime, time, duration, color, swatch,
    //                 image, file, url, email, phone, coordinate, json,
    //                 relation, select
    //
    // Multi-value:    multi_select, multi_relation
    //                 (these allow many rows per variant/attribute in
    //                  ops_variant_attribute_values — the unique constraint
    //                  on that table is conditional)
    //
    // Range:          range  (numeric from/to)
    valueType: {
      type: 'enum',
      enumName: 'ops_attribute_value_type_enum',
      enum: [
        'text',
        'rich_text',
        'number',
        'integer',
        'percentage',
        'currency',
        'boolean',
        'date',
        'datetime',
        'time',
        'duration',
        'color',
        'swatch',
        'image',
        'file',
        'url',
        'email',
        'phone',
        'coordinate',
        'json',
        'range',
        'select',
        'multi_select',
        'relation',
        'multi_relation',
      ],
      required: true,
      default: 'select',
    },

    // UI widget — overrides the default widget for the value type.
    //
    // Single-pick:    dropdown, select (alias), radio, radio_card, pill,
    //                 button_group, swatch, color_picker, image, image_card,
    //                 toggle, switch
    //
    // Multi-pick:     multi_select, multi_checkbox, multi_pill, multi_swatch,
    //                 multi_image, tag_input, chip_input
    //
    // Free input:     input, textarea, rich_text_editor, code_editor,
    //                 number_input, spinner, stepper, slider, range_slider,
    //                 rating, password
    //
    // Relation:       typeahead, autocomplete, combobox, m2o_select
    //
    // Date/time:      date_picker, date_range_picker, time_picker,
    //                 datetime_picker, duration_picker
    //
    // Files / media:  file_upload, drag_drop_upload, image_upload,
    //                 multi_file_upload
    //
    // Specialised:    map, phone_input, url_input, email_input, currency_input,
    //                 percentage_input, json_editor
    displayWidget: {
      type: 'enum',
      enumName: 'ops_attribute_widget_enum',
      enum: [
        // single-pick
        'dropdown', 'select', 'radio', 'radio_card', 'pill', 'button_group',
        'swatch', 'color_picker', 'image', 'image_card', 'toggle', 'switch',
        // multi-pick
        'multi_select', 'multi_checkbox', 'multi_pill', 'multi_swatch',
        'multi_image', 'tag_input', 'chip_input',
        // free input
        'input', 'textarea', 'rich_text_editor', 'code_editor',
        'number_input', 'spinner', 'stepper', 'slider', 'range_slider',
        'rating', 'password',
        // relation
        'typeahead', 'autocomplete', 'combobox', 'm2o_select',
        // date / time
        'date_picker', 'date_range_picker', 'time_picker',
        'datetime_picker', 'duration_picker',
        // files / media
        'file_upload', 'drag_drop_upload', 'image_upload', 'multi_file_upload',
        // specialised
        'map', 'phone_input', 'url_input', 'email_input',
        'currency_input', 'percentage_input', 'json_editor',
        // legacy aliases (don't remove — used in seed data)
        'checkbox',
      ],
      default: 'dropdown',
    },

    // Multi-value attributes (multi_select / multi_relation) — bounds
    // on how many values can be picked. null on either = unbounded.
    minSelections: { type: 'integer' },
    maxSelections: { type: 'integer' },

    // UoM reference for numeric attributes
    uomCode: { type: 'string', length: 20 },

    // Whether values are constrained to a fixed list (`select`/`color`/`swatch`).
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // If false, the attribute is free-form and users enter raw values per variant.
    hasFixedValues: { type: 'boolean', default: true },

    // For `relation` valueType — the target model (e.g. `contacts`)
    relationModel: { type: 'string', length: 100 },

    // Per-instance attributes are NOT part of the variant identity.
    // They live on the StockUnit instead. Example: VIN/chassis on a car
    // is unique per physical asset, not per SKU.
    perInstance: { type: 'boolean', default: false },

    // Determines whether this attribute appears as a filter in the storefront
    isFilterable: { type: 'boolean', default: true },
    // Whether selecting different values generates separate variants
    createsVariant: { type: 'boolean', default: true },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['categoryId'] },
    { columns: ['valueType'] },
  ]
}
