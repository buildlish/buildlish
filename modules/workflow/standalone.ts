import path from 'path'
import { fileURLToPath } from 'url'
import { createStandaloneService } from '@buildlish/core'
import { Workflow, WorkflowExecution, WorkflowNodeExecution, WorkflowCredential } from './models'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const port = Number(process.env.PORT || 8012)
const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3002'
const internalSecret = process.env.INTERNAL_SECRET

createStandaloneService({
  manifest: path.join(__dirname, 'manifest.json'),
  models: [Workflow, WorkflowExecution, WorkflowNodeExecution, WorkflowCredential],
  port,
  gatewayUrl,
  internalSecret,

  setup: async (app) => {
    // Register built-in nodes
    const { registerBuiltinNodes } = await import('./src/nodes/index.js')
    registerBuiltinNodes()

    // Mount workflow routes
    const { workflowRoutes } = await import('./routes/workflow.js')
    app.use('/workflow', workflowRoutes)

    // Start scheduler after tables are ready
    setTimeout(async () => {
      try {
        const { WorkflowScheduler } = await import('./src/WorkflowScheduler.js')
        await WorkflowScheduler.start(gatewayUrl, internalSecret)

        const { WorkflowMCPBridge } = await import('./src/WorkflowMCPBridge.js')
        await WorkflowMCPBridge.registerAll()
      } catch (err: any) {
        console.error('Failed to start WorkflowScheduler:', err.message)
      }
    }, 2000)
  },
})
