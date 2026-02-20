import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

interface FieldLabelProps {
  label: string
  required?: boolean
  error?: string
}

export function FieldLabel({ label, required, error }: FieldLabelProps) {
  return (
    <View style={st.wrap}>
      <Text style={st.label}>
        {label}
        {required ? <Text style={st.required}> *</Text> : null}
      </Text>
      {error ? <Text style={st.error}>{error}</Text> : null}
    </View>
  )
}

const st = StyleSheet.create({
  wrap: { marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '500', color: '#374151' },
  required: { color: '#ef4444' },
  error: { fontSize: 11, color: '#ef4444', marginTop: 2 },
})
