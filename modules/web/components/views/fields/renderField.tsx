import React from 'react'
import {
  StringField,
  EmailField,
  PasswordField,
  BooleanField,
  SelectionField,
  TextField,
  NumberField,
  DateField,
  Many2OneField,
  PhoneField,
  UrlField,
  ColorField,
  SlugField,
  HtmlField,
  TimeField,
  MoneyField,
  JsonField,
  FileField,
  UuidField,
  PageBuilderField,
  One2ManyField,
  RatingField,
  Many2ManyField,
  SignatureField,
  DurationField,
  DynamicLinkField,
  TagField,
  BarcodeField,
  AddressField,
  ImageCropperField,
} from '.'
import { getWidget } from '@/lib/widgetRegistry'
import { translate } from '@/lib/i18n'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { FieldError, useFieldErrors } from '@/lib/validation/FieldError'
import { FieldAiButton } from './FieldAiButton'

export interface RenderFieldOptions {
  fieldName: string
  fieldDef: any
  value: any
  onChange: (val: any) => void
  token: string
  readonly?: boolean
  formData?: Record<string, any>
  /** Model name — enables per-model field overrides via ComponentRegistry */
  model?: string
  /** For translate fields */
  translations?: Record<string, string>
  onTranslationsSave?: (trans: Record<string, string>) => void
  /** For one2many fields */
  parentId?: string
  /** For money field currency change */
  onCurrencyChange?: (currency: string) => void
  /** For one2many totals */
  onTotalsChange?: (totals: Record<string, any>) => void
}

/**
 * Shared field renderer used by all views (FormView, ListView, KanbanView, etc.)
 *
 * Resolution order:
 *   1. Widget name → ComponentRegistry `widget.<name>` or legacy getWidget()
 *   2. ComponentRegistry scoped override `field.<type>:<Model>` (model-specific)
 *   3. Built-in switch/case fallback
 */
export function renderField(opts: RenderFieldOptions): React.ReactNode {
  // ValidationWrapper is the outer layer — it tags the DOM with
  // `data-field` + `data-model` so the Yahya cursor (and any other
  // automation) can target this exact (model, field) pair via a
  // stable selector. Also exposes `data-field-name` for the
  // FormValidationProvider scroll-to-error, adds an invalid ring
  // when the form context reports an error, and renders the inline
  // <FieldError /> below.
  // It safely no-ops when the field is rendered outside a
  // FormValidationProvider (e.g. standalone previews).
  return (
    <ValidationWrapper fieldName={opts.fieldName} model={opts.model}>
      <StudioFieldWrapper fieldName={opts.fieldName} fieldDef={opts.fieldDef} model={opts.model}>
        {renderFieldInner(opts)}
      </StudioFieldWrapper>
    </ValidationWrapper>
  )
}

function ValidationWrapper({ fieldName, model, children }: { fieldName: string; model?: string; children: React.ReactNode }) {
  const errs = useFieldErrors(fieldName)
  const invalid = errs.length > 0
  // Anchor the inline Yahya coachmark to the wrapper so the popover
  // positions correctly and field.suggest can pull sibling-field
  // values from the same form scope.
  const wrapperRef = React.useRef<HTMLDivElement>(null)
  return (
    <div
      ref={wrapperRef}
      // Stable Yahya targeting attrs — always on, not just in Studio.
      data-field={fieldName}
      data-model={model || undefined}
      // Legacy attr the validation provider uses for scroll-to-error.
      data-field-name={fieldName}
      className={[
        'relative',
        invalid && '[&_input]:!border-destructive [&_textarea]:!border-destructive [&_input]:!ring-destructive/30 [&_textarea]:!ring-destructive/30',
      ].filter(Boolean).join(' ')}
    >
      {children}
      <FieldError name={fieldName} />
      {/* Inline Yahya field intelligence. No-ops when the field has
          no model attached (e.g. standalone previews). */}
      {model && <FieldAiButton model={model} field={fieldName} wrapperRef={wrapperRef} />}
    </div>
  )
}

/** Wrapper that adds data attributes for Studio Mode field selection.
 *  Only serializes config when studio is active (avoids JSON.stringify on every render). */
function StudioFieldWrapper({ fieldName, fieldDef, model, children }: { fieldName: string; fieldDef: any; model?: string; children: React.ReactNode }) {
  if (!children) return null
  // Check if studio is enabled — lazy import to avoid circular deps
  const studioEnabled = typeof window !== 'undefined' && (window as any).__STUDIO_ENABLED
  if (!studioEnabled) return <>{children}</>
  return (
    <div
      data-studio-id={`field:${fieldName}`}
      data-studio-type="field"
      data-field={fieldName}
      data-model={model || undefined}
      data-studio-config={JSON.stringify({
        type: fieldDef?.type,
        string: fieldDef?.string,
        required: fieldDef?.required,
        readonly: fieldDef?.readonly,
        invisible: fieldDef?.invisible,
        widget: fieldDef?.widget,
        placeholder: fieldDef?.placeholder,
        help: fieldDef?.help,
      })}
    >
      {children}
    </div>
  )
}

function renderFieldInner(opts: RenderFieldOptions): React.ReactNode {
  const {
    fieldName,
    fieldDef,
    value,
    onChange,
    token,
    readonly = false,
    formData = {},
    model,
    translations,
    onTranslationsSave,
    parentId,
    onCurrencyChange,
    onTotalsChange,
  } = opts

  if (!fieldDef) {
    return null
  }

  const baseProps: any = {
    name: fieldName,
    label: translate(fieldDef.string || fieldName),
    required: fieldDef.required,
    readonly,
    value,
    onChange,
    help: fieldDef.help ? translate(fieldDef.help) : undefined,
  }

  // Pass translation props for translatable fields
  if (fieldDef.translate) {
    baseProps.translate = true
    baseProps.translations = translations || {}
    baseProps.onTranslationsSave = onTranslationsSave
    baseProps.token = token
  }

  // 1. Check widget by name — ComponentRegistry `widget.<name>` first, then legacy
  if (fieldDef.widget) {
    const registryWidget = ComponentRegistry.resolve(`widget.${fieldDef.widget}`, model ? { model } : undefined)
    if (registryWidget) {
      const Widget = registryWidget
      return <Widget {...baseProps} fieldDef={fieldDef} formData={formData} token={token} />
    }
    const RegisteredWidget = getWidget(fieldDef.widget)
    if (RegisteredWidget) {
      return <RegisteredWidget {...baseProps} fieldDef={fieldDef} formData={formData} token={token} />
    }
  }

  // 2. Check for model-scoped field override (e.g. field.string:CrmLead)
  if (model) {
    const fieldType = fieldDef.type || 'string'
    const scopedField = ComponentRegistry.resolve(`field.${fieldType}`, { model })
    if (scopedField && ComponentRegistry.hasOverride(`field.${fieldType}`, { model })) {
      const OverrideField = scopedField
      return <OverrideField {...baseProps} fieldDef={fieldDef} formData={formData} token={token} />
    }
  }

  // 3. Built-in switch/case fallback
  switch (fieldDef.type) {
    case 'char':
    case 'string':
    case 'varchar':
      return <StringField {...baseProps} placeholder={fieldDef.placeholder} maxLength={fieldDef.length} />

    case 'text':
      return <TextField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />

    case 'html':
      return <HtmlField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows} />

    case 'integer':
    case 'smallint':
    case 'serial':
    case 'number':
      return <NumberField {...baseProps} type="integer" min={fieldDef.min} max={fieldDef.max} step={fieldDef.step} placeholder={fieldDef.placeholder} />

    case 'float':
    case 'double':
    case 'real':
      return <NumberField {...baseProps} type="float" min={fieldDef.min} max={fieldDef.max} step={fieldDef.step} placeholder={fieldDef.placeholder} />

    case 'decimal':
    case 'numeric':
      return <NumberField {...baseProps} type="float" step={fieldDef.step || Math.pow(10, -(fieldDef.scale || 2))} placeholder={fieldDef.placeholder} />

    case 'bigint':
    case 'bigserial':
      return <NumberField {...baseProps} type="integer" placeholder={fieldDef.placeholder} />

    case 'money':
      return (
        <MoneyField
          {...baseProps}
          currency={formData[`${fieldName}_currency`] || fieldDef.currency}
          onCurrencyChange={onCurrencyChange}
        />
      )

    case 'boolean':
      return <BooleanField {...baseProps} value={!!value} />

    case 'date':
      return <DateField {...baseProps} />

    case 'datetime':
    case 'timestamp':
    case 'timestamptz':
      return <DateField {...baseProps} includeTime />

    case 'time':
      return <TimeField {...baseProps} />

    case 'selection':
    case 'enum':
      return <SelectionField {...baseProps} options={fieldDef.selection || (fieldDef.enum || []).map((v: string) => [v, v])} placeholder={fieldDef.placeholder} widget={fieldDef.widget} />

    case 'many2one':
    case 'relation':
      return <Many2OneField {...baseProps} relation={fieldDef.relation || fieldDef.reference?.table} token={token} placeholder={fieldDef.placeholder} domain={fieldDef.domain} link={fieldDef.link} />

    case 'email':
      return <EmailField {...baseProps} placeholder={fieldDef.placeholder} />

    case 'phone':
      return <PhoneField {...baseProps} placeholder={fieldDef.placeholder} />

    case 'password':
      return <PasswordField {...baseProps} placeholder={fieldDef.placeholder} />

    case 'url':
      return <UrlField {...baseProps} placeholder={fieldDef.placeholder} />

    case 'slug':
      return <SlugField {...baseProps} placeholder={fieldDef.placeholder} />

    case 'color':
      return <ColorField {...baseProps} />

    case 'uuid':
      return <UuidField {...baseProps} />

    case 'json':
    case 'jsonb':
      if (fieldDef.widget === 'page_builder') {
        return <PageBuilderField {...baseProps} />
      }
      return <JsonField {...baseProps} rows={fieldDef.rows} placeholder={fieldDef.placeholder} />

    case 'bytea':
    case 'blob':
    case 'binary':
      return <FileField {...baseProps} accept={fieldDef.accept} token={token} />

    case 'inet':
    case 'cidr':
    case 'macaddr':
      return <StringField {...baseProps} placeholder={fieldDef.placeholder || fieldDef.type.toUpperCase()} />

    case 'xml':
      return <TextField {...baseProps} placeholder={fieldDef.placeholder} rows={fieldDef.rows || 6} />

    case 'interval':
      return <StringField {...baseProps} placeholder={fieldDef.placeholder || 'e.g. 1 day 2 hours'} />

    case 'point':
    case 'line':
    case 'polygon':
    case 'array':
      return <JsonField {...baseProps} rows={fieldDef.rows || 3} />

    case 'rating':
      return <RatingField {...baseProps} max={fieldDef.max} />

    case 'many2many':
      return <Many2ManyField {...baseProps} relation={fieldDef.relation} token={token} />

    case 'one2many':
      return (
        <One2ManyField
          {...baseProps}
          columns={fieldDef.columns}
          relation={fieldDef.relation}
          foreignKey={fieldDef.foreignKey}
          parentId={parentId}
          token={token}
          compute={fieldDef.compute}
          totals={fieldDef.totals}
          onTotalsChange={onTotalsChange}
        />
      )

    case 'signature':
      return <SignatureField {...baseProps} width={fieldDef.width} height={fieldDef.height} />

    case 'duration':
      return <DurationField {...baseProps} showSeconds={fieldDef.showSeconds} />

    case 'dynamic_link':
      return <DynamicLinkField {...baseProps} token={token} />

    case 'tags':
      return <TagField {...baseProps} options={fieldDef.options} maxTags={fieldDef.maxTags} />

    case 'barcode':
      return <BarcodeField {...baseProps} format={fieldDef.format} />

    case 'address':
      return <AddressField {...baseProps} detailed={fieldDef.detailed} />

    case 'image':
      return <ImageCropperField {...baseProps} aspectRatio={fieldDef.aspectRatio} maxWidth={fieldDef.maxWidth} maxHeight={fieldDef.maxHeight} accept={fieldDef.accept} />

    default:
      return <StringField {...baseProps} placeholder={fieldDef.placeholder} />
  }
}
