export default {
  model: 'workflow_workflows',
  noupdate: true,
  records: [
    {
      xmlid: 'wf_demo_welcome_email',
      name: 'Welcome Email on User Create',
      code: 'welcome_email',
      description: 'Sends a welcome email when a new user is created',
      triggerType: 'model_event',
      triggerConfig: { model: 'users', event: 'afterCreate' },
      status: 'draft',
      mcpEnabled: true,
      mcpToolName: 'wf_welcome_email',
      mcpDescription: 'Send welcome email to a new user',
      nodes: [
        { id: 'trigger', type: 'model_event_trigger', name: 'User Created', position: { x: 100, y: 200 }, parameters: { model: 'users', event: 'afterCreate' } },
        { id: 'set_fields', type: 'set_fields', name: 'Prepare Email', position: { x: 350, y: 200 }, parameters: { fields: { to: '{{trigger.data.email}}', subject: 'Welcome to Buildlish!', body: 'Hello {{trigger.data.firstName}}, your account is ready.' } } },
        { id: 'send_email', type: 'send_email', name: 'Send Email', position: { x: 600, y: 200 }, parameters: { to: '{{nodes.set_fields.output.to}}', subject: '{{nodes.set_fields.output.subject}}', body: '{{nodes.set_fields.output.body}}' } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'set_fields' },
        { id: 'e2', source: 'set_fields', target: 'send_email' },
      ],
    },
  ],
}

export const seedWorkflowDemo = async () => {
  // Demo data seeded by ModuleLoader from manifest.json
}
