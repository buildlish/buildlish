/**
 * VersionService — universal API for recording and querying resource
 * versions. One service for modules, records, definitions, configs —
 * every "versionable" thing in the platform.
 *
 * Standard operations:
 *   • record(input)              — append a new version
 *   • history(type, id)          — list all versions, newest first
 *   • at(type, id, n)            — fetch a specific snapshot
 *   • latest(type, id)           — head of the timeline
 *   • diff(fromId, toId)         — JSON diff between two versions
 *   • rollback(versionId)        — apply a prior snapshot via callback
 *
 * The service is a thin layer over the `resource_versions` table. It
 * computes monotonic version numbers, links parent pointers, and
 * normalizes the timestamp/actor fields. It does NOT itself apply
 * rollbacks — callers (ModuleLoader, BaseModel, generic APIs) pass in
 * an `apply` callback so the service stays domain-agnostic.
 */

import { Logger } from '../logger'
import { ModelRegistry } from '../model/registry'

const logger = new Logger()

export type VersionAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'restored'
  | 'installed'
  | 'upgraded'
  | 'uninstalled'
  | 'rolled_back'
  | 'branched'
  | 'merged'

export interface RecordVersionInput {
  resourceType: string
  resourceId: string
  action: VersionAction
  snapshot?: Record<string, any> | null
  semver?: string
  summary?: string
  actorUserId?: string | null
  actorName?: string | null
  branch?: string
  metadata?: Record<string, any> | null
}

export interface ResourceVersionRow {
  id: string
  resourceType: string
  resourceId: string
  versionNumber: number
  action: VersionAction
  snapshot: Record<string, any> | null
  diff: Record<string, any> | null
  semver: string | null
  summary: string | null
  actorUserId: string | null
  actorName: string | null
  branch: string
  parentVersionId: string | null
  metadata: Record<string, any> | null
  createdAt: Date
  updatedAt: Date
}

export class VersionService {
  /**
   * Append a new version. Returns the row that was inserted, or `null`
   * if the resource_versions table isn't registered yet (early boot).
   * Never throws — versioning failures must not block the underlying
   * operation. Errors are logged.
   */
  static async record(input: RecordVersionInput): Promise<ResourceVersionRow | null> {
    const Model = ModelRegistry.getAllModels().get('resource_versions')
    if (!Model) return null

    try {
      const branch = input.branch || 'main'
      // Find the head version on this branch to compute the next number
      // and the parent pointer. Using a query rather than a counter so
      // concurrent writers don't drift — Postgres will reject duplicates
      // via the (type, id, versionNumber) unique index if it happens.
      const head: any[] = await Model.findAll({
        where: { resourceType: input.resourceType, resourceId: input.resourceId, branch },
        orderBy: ['-versionNumber'],
        limit: 1,
      })

      const prior = head[0]
      const versionNumber = prior ? prior.versionNumber + 1 : 1
      const parentVersionId = prior?.id || null

      const row = await Model.create({
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        versionNumber,
        action: input.action,
        snapshot: input.snapshot ? JSON.stringify(input.snapshot) : null,
        semver: input.semver || null,
        summary: input.summary || null,
        actorUserId: input.actorUserId || null,
        actorName: input.actorName || null,
        branch,
        parentVersionId,
        metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      })
      return row as ResourceVersionRow
    } catch (e: any) {
      logger.warn(`VersionService.record failed for ${input.resourceType}/${input.resourceId}: ${e.message}`)
      return null
    }
  }

  /**
   * Timeline of versions, newest first. Pass `branch` to filter; default
   * returns the main branch only.
   */
  static async history(
    resourceType: string,
    resourceId: string,
    opts: { branch?: string; limit?: number } = {},
  ): Promise<ResourceVersionRow[]> {
    const Model = ModelRegistry.getAllModels().get('resource_versions')
    if (!Model) return []
    try {
      const rows: any[] = await Model.findAll({
        where: { resourceType, resourceId, branch: opts.branch || 'main' },
        orderBy: ['-versionNumber'],
        limit: opts.limit || 200,
      })
      return rows as ResourceVersionRow[]
    } catch {
      return []
    }
  }

  static async latest(resourceType: string, resourceId: string, branch = 'main'): Promise<ResourceVersionRow | null> {
    const list = await this.history(resourceType, resourceId, { branch, limit: 1 })
    return list[0] || null
  }

  static async at(resourceType: string, resourceId: string, versionNumber: number, branch = 'main'): Promise<ResourceVersionRow | null> {
    const Model = ModelRegistry.getAllModels().get('resource_versions')
    if (!Model) return null
    try {
      const rows: any[] = await Model.findAll({
        where: { resourceType, resourceId, versionNumber, branch },
        limit: 1,
      })
      return (rows[0] || null) as ResourceVersionRow | null
    } catch {
      return null
    }
  }

  /**
   * JSON diff between two versions. Output shape:
   *   { added: {...}, removed: {...}, changed: { field: [from, to] } }
   * Both args can be ids or version rows. Either side may be `null` to
   * diff against an empty snapshot (e.g. show what `created` added).
   */
  static async diff(
    fromId: string | ResourceVersionRow | null,
    toId: string | ResourceVersionRow,
  ): Promise<{ added: Record<string, any>; removed: Record<string, any>; changed: Record<string, [any, any]> }> {
    const Model = ModelRegistry.getAllModels().get('resource_versions')
    if (!Model) return { added: {}, removed: {}, changed: {} }

    const resolve = async (x: string | ResourceVersionRow | null): Promise<ResourceVersionRow | null> => {
      if (!x) return null
      if (typeof x === 'string') {
        const rows: any[] = await Model.findAll({ where: { id: x }, limit: 1 })
        return rows[0] || null
      }
      return x
    }

    const [from, to] = await Promise.all([resolve(fromId), resolve(toId)])
    const a = (from?.snapshot as any) || {}
    const b = (to?.snapshot as any) || {}

    const added: Record<string, any> = {}
    const removed: Record<string, any> = {}
    const changed: Record<string, [any, any]> = {}

    for (const key of Object.keys(b)) {
      if (!(key in a)) added[key] = b[key]
      else if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) changed[key] = [a[key], b[key]]
    }
    for (const key of Object.keys(a)) {
      if (!(key in b)) removed[key] = a[key]
    }

    return { added, removed, changed }
  }

  /**
   * Roll back to a prior version. The service records a new
   * `rolled_back` version pointing at the target and returns the
   * target's snapshot. The CALLER applies the snapshot to the actual
   * resource (we don't know whether that means UPDATE-ing a row,
   * re-installing a module, or rewriting a config — that's
   * domain-specific).
   */
  static async rollback(
    versionId: string,
    opts: { actorUserId?: string; actorName?: string; summary?: string; metadata?: Record<string, any> } = {},
  ): Promise<{ target: ResourceVersionRow; newVersion: ResourceVersionRow | null } | null> {
    const Model = ModelRegistry.getAllModels().get('resource_versions')
    if (!Model) return null
    try {
      const rows: any[] = await Model.findAll({ where: { id: versionId }, limit: 1 })
      const target = rows[0] as ResourceVersionRow | undefined
      if (!target) return null

      const newVersion = await this.record({
        resourceType: target.resourceType,
        resourceId: target.resourceId,
        action: 'rolled_back',
        snapshot: target.snapshot || undefined,
        semver: target.semver || undefined,
        summary: opts.summary || `Rolled back to v${target.versionNumber}`,
        actorUserId: opts.actorUserId,
        actorName: opts.actorName,
        metadata: { ...opts.metadata, rolledBackToVersion: target.versionNumber, rolledBackToId: target.id },
      })

      return { target, newVersion }
    } catch (e: any) {
      logger.warn(`VersionService.rollback failed for ${versionId}: ${e.message}`)
      return null
    }
  }
}
