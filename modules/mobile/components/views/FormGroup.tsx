import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { renderField } from './fields'
import type { GroupDefinition, FieldDefinition } from '../../types/view.types'

interface FormGroupProps {
  group: GroupDefinition
  fields: Record<string, FieldDefinition>
  formData: Record<string, any>
  onFieldChange: (name: string, value: any) => void
  readonly: boolean
  errors?: Record<string, string>
}

export function FormGroup({
  group, fields, formData, onFieldChange, readonly, errors,
}: FormGroupProps) {
  const visibleFields = group.fields.filter((name) => {
    const def = fields[name]
    return def && !def.invisible
  })

  if (visibleFields.length === 0) return null

  return (
    <View style={st.container}>
      {group.string ? <Text style={st.title}>{group.string}</Text> : null}
      {visibleFields.map((name) => {
        const fieldDef = fields[name]
        return (
          <View key={name}>
            {renderField({
              name,
              fieldDef,
              value: formData[name],
              onChange: readonly || fieldDef.readonly
                ? undefined
                : (val: any) => onFieldChange(name, val),
              readonly: readonly || !!fieldDef.readonly,
              error: errors?.[name],
            })}
          </View>
        )
      })}
    </View>
  )
}

const st = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
})
