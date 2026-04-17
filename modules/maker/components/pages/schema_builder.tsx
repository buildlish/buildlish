import React from 'react'
import { SchemaBuilder } from '../SchemaBuilder'

export const fullPage = true

interface SchemaBuilderPageProps {
  token: string
  user?: any
}

function SchemaBuilderPage({ token }: SchemaBuilderPageProps) {
  return <SchemaBuilder token={token} />
}

export default SchemaBuilderPage
