import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { FieldLabel } from './FieldLabel'

interface SelectionFieldProps {
  name: string
  label: string
  value?: string
  onChange?: (value: string) => void
  required?: boolean
  readonly?: boolean
  placeholder?: string
  error?: string
  options?: Array<[string, string]>
}

export function SelectionField({
  label, value, onChange, required, readonly, error, options = [],
}: SelectionFieldProps) {
  const selectedLabel = options.find(([k]) => k === value)?.[1] ?? ''

  if (readonly) {
    return (
      <View style={st.wrap}>
        <FieldLabel label={label} required={required} error={error} />
        <Text style={st.readOnly}>{selectedLabel || '—'}</Text>
      </View>
    )
  }

  return (
    <View style={st.wrap}>
      <FieldLabel label={label} required={required} error={error} />
      <View style={st.chipContainer}>
        {options.map(([key, lbl]) => {
          const active = key === value
          return (
            <Pressable
              key={key}
              style={[st.chip, active && st.chipActive]}
              onPress={() => onChange?.(active ? '' : key)}
            >
              <Text style={[st.chipText, active && st.chipTextActive]}>
                {lbl}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  readOnly: { fontSize: 15, color: '#111827', paddingVertical: 10 },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  chipActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6',
  },
  chipText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#3b82f6',
    fontWeight: '600',
  },
})
