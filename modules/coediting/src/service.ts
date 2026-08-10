/**
 * CoeditService — backend-agnostic engine for collaborative editing.
 *
 * Pluggable backends:
 *   • 'log' (default, no deps) — last-writer-wins with full history.
 *     Adequate for short rich-text fields; trivially safe under
 *     concurrent edits (the last update wins, others are preserved
 *     in the log for undo / "see what they typed" UI).
 *   • 'yjs' — server holds a Y.Doc, applies incoming Y updates,
 *     fans out merged state. Needs the `yjs` dep — not wired in
 *     this module (no runtime cost when unused); a follow-up
 *     `coediting-yjs` adapter module registers itself via
 *     `CoeditService.registerBackend('yjs', ...)`.
 *   • 'ot' — server-side operational transform, similar adapter
 *     contract.
 *
 * The transport (WebSocket message shape) is identical across
 * backends — only the payload bytes differ. UIs can switch backends
 * per field without rewriting their editor wiring.
 */
import { ModelRegistry, logger } from '@buildlish/core'

const M = (name: string) => ModelRegistry.getAllModels().get(name)

export type CoeditBackend = 'log' | 'yjs' | 'ot'

export interface CoeditOp {
  /** Backend payload (shape depends on `backend`). */
  payload: any
  /** Lamport-ish client clock — used by OT/CRDT engines for ordering. */
  clientClock?: number
  /** For the publisher's own-echo filter. */
  originSocketId?: string
  /** Acting user. */
  userId?: string | null
}

export interface CoeditState {
  docId: string
  revision: number
  snapshot: any
  snapshotRevision: number
  /** Updates with `revision > snapshotRevision`. Snapshots fold these
   *  into the base periodically. */
  pendingUpdates: Array<{ revision: number; payload: any; userId?: string; originSocketId?: string }>
  backend: CoeditBackend
}

type BackendAdapter = {
  /** Apply an incoming op to the stored snapshot and produce the next
   *  snapshot. Pure function — no I/O. The service handles persistence. */
  apply(snapshot: any, op: CoeditOp): any
}

const ADAPTERS = new Map<CoeditBackend, BackendAdapter>()

// Default 'log' adapter — last-writer-wins on the `text` field.
ADAPTERS.set('log', {
  apply(_snapshot, op) {
    return { text: typeof op.payload?.text === 'string' ? op.payload.text : '' }
  },
})

export class CoeditService {
  /** Register an external backend (e.g. yjs / ot adapter modules). */
  static registerBackend(name: CoeditBackend, adapter: BackendAdapter): void {
    ADAPTERS.set(name, adapter)
    logger.info(`[coediting] registered backend: ${name}`)
  }

  /** Ensure a doc row exists for (model, recordId, fieldName). Returns it. */
  static async ensureDoc(model: string, recordId: string, fieldName: string, backend: CoeditBackend = 'log'): Promise<any> {
    const D = M('coedit_documents')
    if (!D) throw new Error('coedit_documents model not registered')
    const existing: any[] = await D.findAll({ where: { model, recordId, fieldName }, limit: 1 })
    if (existing.length > 0) return existing[0]
    return D.create({ model, recordId, fieldName, backend, snapshot: backend === 'log' ? { text: '' } : null, revision: 0, snapshotRevision: 0 })
  }

  /** Submit an op against the doc. Returns the assigned revision and
   *  the new snapshot. The transport fans the assignment back to
   *  every subscriber so they can converge. */
  static async submit(model: string, recordId: string, fieldName: string, op: CoeditOp): Promise<{ revision: number; snapshot: any }> {
    const D = M('coedit_documents')
    const U = M('coedit_updates')
    if (!D || !U) throw new Error('coediting models not registered')

    const doc = await this.ensureDoc(model, recordId, fieldName)
    const adapter = ADAPTERS.get(doc.backend) || ADAPTERS.get('log')!

    const nextRevision = Number(doc.revision) + 1
    const newSnapshot = adapter.apply(doc.snapshot, op)

    await U.create({
      docId: doc.id,
      revision: nextRevision,
      originSocketId: op.originSocketId ?? null,
      userId: op.userId ?? null,
      payload: op.payload,
      clientClock: op.clientClock ?? null,
    })
    await D.update(doc.id, {
      revision: nextRevision,
      snapshot: newSnapshot,
      snapshotRevision: nextRevision,    // log backend snapshots every op (LWW)
      lastEditorUserId: op.userId ?? null,
      lastEditedAt: new Date().toISOString(),
    })

    return { revision: nextRevision, snapshot: newSnapshot }
  }

  /** Read the current state, including any pending updates beyond
   *  the snapshot. New joiners use this for bootstrap. */
  static async load(model: string, recordId: string, fieldName: string): Promise<CoeditState | null> {
    const D = M('coedit_documents')
    const U = M('coedit_updates')
    if (!D || !U) return null
    const rows: any[] = await D.findAll({ where: { model, recordId, fieldName }, limit: 1 })
    if (rows.length === 0) return null
    const doc = rows[0]
    const pending: any[] = await U.findAll({
      where: { docId: doc.id },
      orderBy: { revision: 'asc' },
      limit: 1000,
    })
    return {
      docId: doc.id,
      revision: Number(doc.revision),
      snapshot: doc.snapshot,
      snapshotRevision: Number(doc.snapshotRevision),
      pendingUpdates: pending
        .filter((u) => Number(u.revision) > Number(doc.snapshotRevision))
        .map((u) => ({ revision: Number(u.revision), payload: u.payload, userId: u.userId, originSocketId: u.originSocketId })),
      backend: doc.backend,
    }
  }

  /** Compactor — folds pending updates into the snapshot, then deletes
   *  the folded updates. Idempotent: re-running is a no-op. */
  static async compact(docId: string, threshold = 200): Promise<{ compacted: number }> {
    const D = M('coedit_documents')
    const U = M('coedit_updates')
    if (!D || !U) return { compacted: 0 }
    const doc: any = await D.findById(docId)
    if (!doc) return { compacted: 0 }
    const updates: any[] = await U.findAll({ where: { docId }, orderBy: { revision: 'asc' }, limit: 5000 })
    const beyondSnapshot = updates.filter((u) => Number(u.revision) > Number(doc.snapshotRevision))
    if (beyondSnapshot.length < threshold) return { compacted: 0 }

    const adapter = ADAPTERS.get(doc.backend) || ADAPTERS.get('log')!
    let snapshot = doc.snapshot
    for (const u of beyondSnapshot) snapshot = adapter.apply(snapshot, { payload: u.payload, userId: u.userId })
    const newSnapshotRev = Number(beyondSnapshot[beyondSnapshot.length - 1]!.revision)

    await D.update(docId, { snapshot, snapshotRevision: newSnapshotRev })
    // Drop folded updates. Newer ones (added during compact) keep their place.
    const foldedIds = beyondSnapshot.map((u) => u.id)
    for (const id of foldedIds) await U.delete(id).catch(() => {})
    return { compacted: foldedIds.length }
  }
}
