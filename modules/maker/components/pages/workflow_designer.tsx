import React from 'react'
import { WorkflowDesigner } from '../WorkflowDesigner'

export const fullPage = true

interface WorkflowDesignerPageProps {
  token: string
  user?: any
}

function WorkflowDesignerPage({ token }: WorkflowDesignerPageProps) {
  return <WorkflowDesigner token={token} />
}

export default WorkflowDesignerPage
