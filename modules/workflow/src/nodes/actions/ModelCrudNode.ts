import { ModelRegistry } from '@buildlish/core'
import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class ModelCrudNode implements IWorkflowNode {
  type = 'model_crud'
  category = 'action' as const
  name = 'Model CRUD'
  description = 'Create, read, update, or delete records in any Buildlish model'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { operation, model, data, domain, id, fields, limit, orderBy } = parameters

    const Model = ModelRegistry.get(model)
    if (!Model) throw new Error(`Model "${model}" not found`)

    switch (operation) {
      case 'create': {
        const record = await (Model as any).create(data || input.items[0])
        return { items: [record] }
      }
      case 'read': {
        if (id) {
          const record = await (Model as any).findById(id)
          return { items: record ? [record] : [] }
        }
        const result = await (Model as any).findAll({
          where: domain || {},
          limit: limit || 50,
          orderBy: orderBy || [],
        })
        return { items: result.data || result || [] }
      }
      case 'update': {
        const recordId = id || input.items[0]?.id
        if (!recordId) throw new Error('Update requires an ID')
        const updated = await (Model as any).update(recordId, data || input.items[0])
        return { items: [updated] }
      }
      case 'delete': {
        const deleteId = id || input.items[0]?.id
        if (!deleteId) throw new Error('Delete requires an ID')
        await (Model as any).delete(deleteId)
        return { items: [{ deleted: true, id: deleteId }] }
      }
      default:
        throw new Error(`Unknown operation: ${operation}`)
    }
  }
}
