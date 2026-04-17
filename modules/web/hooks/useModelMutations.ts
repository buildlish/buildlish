import { useMutation, useQueryClient } from '@tanstack/react-query'
import { modelKeys } from './useModelQuery'
import { toast } from 'sonner'

// ── Types ─────────────────────────────────────────────────────────────

interface MutationContext {
  model: string
  token: string
}

// ── Create Mutation ───────────────────────────────────────────────────

export function useCreateRecord({ model, token }: MutationContext) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch(`/api/data/${model}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Create failed')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: modelKeys.all(model) })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })
}

// ── Update Mutation ───────────────────────────────────────────────────

export function useUpdateRecord({ model, token }: MutationContext) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await fetch(`/api/data/${model}/${id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Update failed')
      }
      return res.json()
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: modelKeys.all(model) })
      qc.invalidateQueries({ queryKey: modelKeys.detail(model, variables.id) })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })
}

// ── Delete Mutation ───────────────────────────────────────────────────

export function useDeleteRecord({ model, token }: MutationContext) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/data/${model}/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Delete failed')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: modelKeys.all(model) })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })
}

// ── Bulk Delete Mutation ──────────────────────────────────────────────

export function useBulkDeleteRecords({ model, token }: MutationContext) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(
        ids.map((id) =>
          fetch(`/api/data/${model}/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      )
      const failed = results.filter((r) => r.status === 'rejected').length
      if (failed > 0) throw new Error(`${failed} of ${ids.length} deletions failed`)
      return { deleted: ids.length - failed }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: modelKeys.all(model) })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })
}

// ── Duplicate Mutation ────────────────────────────────────────────────

const SYSTEM_KEYS = ['id', 'created_at', 'updated_at', 'createdAt', 'updatedAt', 'created_by', 'updated_by']

export function useDuplicateRecord({ model, token }: MutationContext) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (record: Record<string, unknown>) => {
      const data = { ...record }
      for (const key of SYSTEM_KEYS) delete data[key]

      const res = await fetch(`/api/data/${model}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Duplicate failed')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: modelKeys.all(model) })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })
}
