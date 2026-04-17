import React from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, Trash2, FolderPlus } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import type { FilterGroup, FilterCondition, FieldDefinition } from '@/types/view.types'

// Operators by field type
const OPERATORS_BY_TYPE: Record<string, { value: string; label: string }[]> = {
  string: [
    { value: 'ilike', label: 'base.filter.contains' },
    { value: '=', label: 'base.filter.equals' },
    { value: '!=', label: 'base.filter.not_equals' },
    { value: 'not ilike', label: 'base.filter.not_contains' },
    { value: 'is null', label: 'base.filter.is_empty' },
    { value: 'is not null', label: 'base.filter.is_not_empty' },
  ],
  number: [
    { value: '=', label: 'base.filter.equals' },
    { value: '!=', label: 'base.filter.not_equals' },
    { value: '>', label: 'base.filter.greater_than' },
    { value: '<', label: 'base.filter.less_than' },
    { value: '>=', label: 'base.filter.greater_or_equal' },
    { value: '<=', label: 'base.filter.less_or_equal' },
    { value: 'between', label: 'base.filter.between' },
  ],
  date: [
    { value: '=', label: 'base.filter.equals' },
    { value: '!=', label: 'base.filter.not_equals' },
    { value: '>', label: 'base.filter.after' },
    { value: '<', label: 'base.filter.before' },
    { value: '>=', label: 'base.filter.on_or_after' },
    { value: '<=', label: 'base.filter.on_or_before' },
    { value: 'between', label: 'base.filter.between' },
    { value: 'is null', label: 'base.filter.is_empty' },
  ],
  boolean: [
    { value: '=', label: 'base.filter.is' },
  ],
  selection: [
    { value: '=', label: 'base.filter.equals' },
    { value: '!=', label: 'base.filter.not_equals' },
    { value: 'in', label: 'base.filter.in' },
    { value: 'not in', label: 'base.filter.not_in' },
  ],
  many2one: [
    { value: '=', label: 'base.filter.equals' },
    { value: '!=', label: 'base.filter.not_equals' },
    { value: 'is null', label: 'base.filter.is_empty' },
    { value: 'is not null', label: 'base.filter.is_not_empty' },
  ],
}

function getOperatorsForType(type: string): { value: string; label: string }[] {
  if (['integer', 'float', 'decimal', 'numeric', 'double', 'money', 'number'].includes(type)) {
    return OPERATORS_BY_TYPE.number!
  }
  if (['date', 'datetime', 'timestamp', 'timestamptz'].includes(type)) {
    return OPERATORS_BY_TYPE.date!
  }
  if (['boolean'].includes(type)) {
    return OPERATORS_BY_TYPE.boolean!
  }
  if (['selection', 'enum'].includes(type)) {
    return OPERATORS_BY_TYPE.selection!
  }
  if (['many2one', 'relation'].includes(type)) {
    return OPERATORS_BY_TYPE.many2one!
  }
  return OPERATORS_BY_TYPE.string!
}

function isNullaryOperator(op: string): boolean {
  return op === 'is null' || op === 'is not null'
}

interface FilterGroupBuilderProps {
  group: FilterGroup
  onChange: (group: FilterGroup) => void
  fields: Record<string, FieldDefinition>
  depth?: number
}

export const FilterGroupBuilder: React.FC<FilterGroupBuilderProps> = ({
  group,
  onChange,
  fields,
  depth = 0,
}) => {
  const { t } = useTranslation()

  // Filter out system/invisible fields for the field selector
  const fieldOptions = Object.entries(fields)
    .filter(([key, def]) => {
      if (def.invisible || def.hidden) return false
      if (['one2many', 'many2many', 'json', 'text'].includes(def.type)) return false
      if (['id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at', 'tenant_id'].includes(key)) return false
      return true
    })
    .map(([key, def]) => ({
      value: key,
      label: def.string || key,
    }))

  const toggleOperator = () => {
    onChange({ ...group, operator: group.operator === 'AND' ? 'OR' : 'AND' })
  }

  const addCondition = () => {
    const firstField = fieldOptions[0]?.value || ''
    const fieldDef = fields[firstField]
    const operators = fieldDef ? getOperatorsForType(fieldDef.type) : OPERATORS_BY_TYPE.string!
    const newCondition: FilterCondition = {
      field: firstField,
      operator: operators[0]?.value || '=',
      value: '',
    }
    onChange({ ...group, conditions: [...group.conditions, newCondition] })
  }

  const addSubGroup = () => {
    const subGroup: FilterGroup = {
      operator: group.operator === 'AND' ? 'OR' : 'AND',
      conditions: [],
      groups: [],
    }
    onChange({ ...group, groups: [...group.groups, subGroup] })
  }

  const updateCondition = (index: number, condition: FilterCondition) => {
    const updated = [...group.conditions]
    updated[index] = condition
    onChange({ ...group, conditions: updated })
  }

  const removeCondition = (index: number) => {
    onChange({ ...group, conditions: group.conditions.filter((_, i) => i !== index) })
  }

  const updateSubGroup = (index: number, subGroup: FilterGroup) => {
    const updated = [...group.groups]
    updated[index] = subGroup
    onChange({ ...group, groups: updated })
  }

  const removeSubGroup = (index: number) => {
    onChange({ ...group, groups: group.groups.filter((_, i) => i !== index) })
  }

  const handleFieldChange = (index: number, fieldName: string) => {
    const fieldDef = fields[fieldName]
    const operators = fieldDef ? getOperatorsForType(fieldDef.type) : OPERATORS_BY_TYPE.string!
    updateCondition(index, {
      field: fieldName,
      operator: operators[0]?.value || '=',
      value: '',
    })
  }

  const handleOperatorChange = (index: number, operator: string) => {
    const condition = group.conditions[index]
    updateCondition(index, {
      ...condition!,
      operator,
      value: isNullaryOperator(operator) ? '' : condition!.value,
    })
  }

  const renderValueInput = (condition: FilterCondition, index: number) => {
    if (isNullaryOperator(condition.operator)) return null

    const fieldDef = fields[condition.field]
    if (!fieldDef) {
      return (
        <Input
          value={condition.value || ''}
          onChange={e => updateCondition(index, { ...condition, value: e.target.value })}
          className="h-8 text-sm flex-1"
          placeholder={t('base.filter.value')}
        />
      )
    }

    // Boolean
    if (fieldDef.type === 'boolean') {
      return (
        <Select
          value={condition.value === true || condition.value === 'true' ? 'true' : 'false'}
          onValueChange={v => updateCondition(index, { ...condition, value: v === 'true' })}
        >
          <SelectTrigger className="h-8 text-sm flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="true">{t('base.field.yes')}</SelectItem>
            <SelectItem value="false">{t('base.field.no')}</SelectItem>
          </SelectContent>
        </Select>
      )
    }

    // Selection / Enum
    if ((fieldDef.type === 'selection' || fieldDef.type === 'enum') && fieldDef.selection) {
      return (
        <Select
          value={String(condition.value || '')}
          onValueChange={v => updateCondition(index, { ...condition, value: v })}
        >
          <SelectTrigger className="h-8 text-sm flex-1">
            <SelectValue placeholder={t('base.filter.select_value')} />
          </SelectTrigger>
          <SelectContent>
            {fieldDef.selection.map(([val, label]) => (
              <SelectItem key={val} value={val}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }

    // Number types
    if (['integer', 'float', 'decimal', 'numeric', 'double', 'money', 'number'].includes(fieldDef.type)) {
      return (
        <Input
          type="number"
          value={condition.value ?? ''}
          onChange={e => updateCondition(index, { ...condition, value: e.target.value ? Number(e.target.value) : '' })}
          className="h-8 text-sm flex-1"
          placeholder="0"
        />
      )
    }

    // Date types
    if (['date', 'datetime', 'timestamp', 'timestamptz'].includes(fieldDef.type)) {
      return (
        <Input
          type="date"
          value={condition.value || ''}
          onChange={e => updateCondition(index, { ...condition, value: e.target.value })}
          className="h-8 text-sm flex-1"
        />
      )
    }

    // Default: text input
    return (
      <Input
        value={condition.value || ''}
        onChange={e => updateCondition(index, { ...condition, value: e.target.value })}
        className="h-8 text-sm flex-1"
        placeholder={t('base.filter.value')}
      />
    )
  }

  return (
    <div className={cn(
      'space-y-2',
      depth > 0 && 'ms-4 ps-4 border-s-2 border-dashed border-muted-foreground/30'
    )}>
      {/* Group operator toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleOperator}
          className="text-xs font-semibold px-2 py-0.5 rounded-full border hover:bg-muted transition-colors"
        >
          {group.operator}
        </button>
        <span className="text-xs text-muted-foreground">
          {group.operator === 'AND'
            ? t('base.filter.match_all')
            : t('base.filter.match_any')}
        </span>
      </div>

      {/* Conditions */}
      {group.conditions.map((condition, index) => (
        <div key={index} className="flex items-center gap-2 flex-wrap">
          {/* Field selector */}
          <Select value={condition.field} onValueChange={v => handleFieldChange(index, v)}>
            <SelectTrigger className="h-8 text-sm w-[160px]">
              <SelectValue placeholder={t('base.filter.field')} />
            </SelectTrigger>
            <SelectContent>
              {fieldOptions.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{t(opt.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Operator selector */}
          <Select value={condition.operator} onValueChange={v => handleOperatorChange(index, v)}>
            <SelectTrigger className="h-8 text-sm w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {getOperatorsForType(fields[condition.field]?.type || 'string').map(op => (
                <SelectItem key={op.value} value={op.value}>{t(op.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Value input */}
          {renderValueInput(condition, index)}

          {/* Remove */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 shrink-0"
            onClick={() => removeCondition(index)}
          >
            <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
          </Button>
        </div>
      ))}

      {/* Sub-groups */}
      {group.groups.map((subGroup, index) => (
        <div key={`g-${index}`} className="relative">
          <FilterGroupBuilder
            group={subGroup}
            onChange={g => updateSubGroup(index, g)}
            fields={fields}
            depth={depth + 1}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute top-0 end-0 h-6 w-6 p-0"
            onClick={() => removeSubGroup(index)}
          >
            <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
          </Button>
        </div>
      ))}

      {/* Add buttons */}
      <div className="flex gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs gap-1"
          onClick={addCondition}
        >
          <Plus className="h-3 w-3" />
          {t('base.filter.add_condition')}
        </Button>
        {depth < 2 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={addSubGroup}
          >
            <FolderPlus className="h-3 w-3" />
            {t('base.filter.add_group')}
          </Button>
        )}
      </div>
    </div>
  )
}
