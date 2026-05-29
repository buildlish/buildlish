import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * 1:1 note — one agenda item / action item / talking point within a
 * 1:1. The same table powers both ad-hoc agenda points and action
 * items via `noteKind`. Privacy is enforced by `visibility` so an
 * employee's private note never leaks into the manager's projection.
 */
@Model({
  tableName: 'hr_one_on_one_notes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OneOnOneNote extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    oneOnOneId: { type: 'uuid', required: true, reference: { table: 'hr_one_on_ones', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 10 },
    addedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    noteKind: {
      type: 'enum',
      enumName: 'hr_one_on_one_note_kind_enum',
      enum: ['agenda_item', 'talking_point', 'action_item', 'decision', 'feedback', 'question', 'win', 'blocker', 'follow_up', 'shoutout', 'sentiment'],
      default: 'agenda_item',
      required: true,
    },

    title: { type: 'string', length: 300 },
    body: { type: 'text' },

    visibility: {
      type: 'enum',
      enumName: 'hr_one_on_one_note_visibility_enum',
      enum: ['both', 'manager_only', 'employee_only', 'hr_only'],
      default: 'both',
    },
    isPrivate: { type: 'boolean', default: false },

    assignedToEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    dueDate: { type: 'date' },
    completedAt: { type: 'datetime' },
    completedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    carriedForwardFromNoteId: { type: 'uuid', reference: { table: 'hr_one_on_one_notes', field: 'id', onDelete: 'SET NULL' } },

    relatedGoalId: { type: 'uuid', reference: { table: 'hr_goals', field: 'id', onDelete: 'SET NULL' } },
    relatedDevelopmentGoalId: { type: 'uuid', reference: { table: 'hr_development_goals', field: 'id', onDelete: 'SET NULL' } },
    relatedTable: { type: 'string', length: 100 },
    relatedId: { type: 'uuid' },

    state: {
      type: 'enum',
      enumName: 'hr_one_on_one_note_state_enum',
      enum: ['open', 'in_progress', 'completed', 'cancelled', 'carried_over', 'archived'],
      default: 'open',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['oneOnOneId', 'sequence'] },
    { columns: ['assignedToEmployeeId', 'state'] },
    { columns: ['noteKind'] },
    { columns: ['dueDate'] },
  ]

  static async actionMarkComplete(ids: string[]) {
    for (const id of ids) {
      const n: any = await (this as any).findById(id)
      if (!n || n.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', completedAt: new Date() })
      eventBus.emit('one_on_one_note:completed', { id, ...n })
    }
    return { effect: 'reload' as const, message: `${ids.length} action item(s) completed`, type: 'success' as const }
  }
}
