/**
 * Composes mixin lifecycle hooks with the model's own hooks.
 * Mixin hooks run first (in order), then the model's own hook.
 */
export class HookRunner {
  static async runBeforeCreate<T>(modelClass: any, data: Partial<T>): Promise<Partial<T>> {
    let d = data
    for (const hooks of modelClass._mixinHooks || []) {
      if (hooks.beforeCreate) d = await hooks.beforeCreate(d)
    }
    return modelClass.beforeCreate(d)
  }

  static async runAfterCreate<T>(modelClass: any, record: T, data: Partial<T>): Promise<void> {
    for (const hooks of modelClass._mixinHooks || []) {
      if (hooks.afterCreate) await hooks.afterCreate(record, data)
    }
    await modelClass.afterCreate(record, data)
  }

  static async runBeforeUpdate<T>(modelClass: any, id: string, data: Partial<T>, existing: T): Promise<Partial<T>> {
    let d = data
    for (const hooks of modelClass._mixinHooks || []) {
      if (hooks.beforeUpdate) d = await hooks.beforeUpdate(id, d, existing)
    }
    return modelClass.beforeUpdate(id, d, existing)
  }

  static async runAfterUpdate<T>(modelClass: any, record: T, oldRecord: T, data: Partial<T>): Promise<void> {
    for (const hooks of modelClass._mixinHooks || []) {
      if (hooks.afterUpdate) await hooks.afterUpdate(record, oldRecord, data)
    }
    await modelClass.afterUpdate(record, oldRecord, data)
  }

  static async runBeforeDelete(modelClass: any, id: string, existing: any): Promise<void> {
    for (const hooks of modelClass._mixinHooks || []) {
      if (hooks.beforeDelete) await hooks.beforeDelete(id, existing)
    }
    await modelClass.beforeDelete(id, existing)
  }

  static async runAfterDelete(modelClass: any, id: string, existing: any): Promise<void> {
    for (const hooks of modelClass._mixinHooks || []) {
      if (hooks.afterDelete) await hooks.afterDelete(id, existing)
    }
    await modelClass.afterDelete(id, existing)
  }
}
