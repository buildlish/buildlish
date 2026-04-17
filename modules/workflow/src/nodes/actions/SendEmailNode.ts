import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class SendEmailNode implements IWorkflowNode {
  type = 'send_email'
  category = 'action' as const
  name = 'Send Email'
  description = 'Send an email via the mail service or SMTP'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const { to, subject, body, cc, bcc, from } = parameters
    if (!to || !subject) throw new Error('Send Email requires to and subject')

    // Route through the queue module's email handler
    try {
      const { QueueProcessor } = await import('../../../../queue/src/QueueProcessor')
      await QueueProcessor.enqueue({
        name: `Email: ${subject}`,
        jobType: 'email',
        payload: { to, subject, body, cc, bcc, from },
        module: 'workflow',
        referenceModel: 'workflow_executions',
        referenceId: context.executionId,
      })
    } catch {
      // Queue module might not be available — fall back to direct API call
      const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
      await fetch(`${gatewayUrl}/api/v1/mail_messages/action/sendEmail`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [], params: { to, subject, body, cc, bcc, from } }),
      })
    }

    return { items: [{ sent: true, to, subject }] }
  }
}
