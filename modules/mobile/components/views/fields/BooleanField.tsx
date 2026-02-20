import React from 'react'
import { View, Text, Switch, StyleSheet } from 'react-native'

interface BooleanFieldProps {
  name: string
  label: string
  value?: boolean
  onChange?: (value: boolean) => void
  required?: boolean
  readonly?: boolean
  error?: string
}

export function BooleanField({
  label, value, onChange, readonly, error,
}: BooleanFieldProps) {
  return (
    <View style={st.wrap}>
      <View style={st.row}>
        <Text style={st.label}>{label}</Text>
        <Switch
          value={!!value}
          onValueChange={readonly ? undefined : onChange}
          disabled={readonly}
          trackColor={{ false: '#d1d5db', true: '#3b82f6' }}
          thumbColor="#fff"
        />
      </View>
      {error ? <Text style={st.error}>{error}</Text> : null}
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  label: { fontSize: 15, color: '#374151', flex: 1 },
  error: { fontSize: 11, color: '#ef4444', marginTop: 2 },
})
