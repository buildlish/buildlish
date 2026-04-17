import { useState, useCallback, useRef, useEffect } from 'react'

export interface ColumnConfig {
  key: string
  label: string
  visible: boolean
  width: number
  minWidth: number
}

const DEFAULT_MIN_WIDTH = 60
const DEFAULT_WIDTH = 150

function loadConfig(storageKey: string): Record<string, { visible: boolean; width: number }> | null {
  try {
    const raw = localStorage.getItem(`col_resize_${storageKey}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveConfig(storageKey: string, configs: ColumnConfig[]) {
  const data: Record<string, { visible: boolean; width: number }> = {}
  for (const c of configs) {
    data[c.key] = { visible: c.visible, width: c.width }
  }
  localStorage.setItem(`col_resize_${storageKey}`, JSON.stringify(data))
}

export function useColumnResize(
  storageKey: string,
  columns: { key: string; label: string; minWidth?: number; defaultWidth?: number; defaultVisible?: boolean }[],
) {
  const [configs, setConfigs] = useState<ColumnConfig[]>(() => {
    const saved = loadConfig(storageKey)
    return columns.map((col) => ({
      key: col.key,
      label: col.label,
      visible: saved?.[col.key]?.visible ?? col.defaultVisible ?? true,
      width: saved?.[col.key]?.width ?? col.defaultWidth ?? DEFAULT_WIDTH,
      minWidth: col.minWidth ?? DEFAULT_MIN_WIDTH,
    }))
  })

  // Sync when columns change (e.g. different model)
  useEffect(() => {
    const saved = loadConfig(storageKey)
    setConfigs(
      columns.map((col) => ({
        key: col.key,
        label: col.label,
        visible: saved?.[col.key]?.visible ?? col.defaultVisible ?? true,
        width: saved?.[col.key]?.width ?? col.defaultWidth ?? DEFAULT_WIDTH,
        minWidth: col.minWidth ?? DEFAULT_MIN_WIDTH,
      })),
    )
  }, [storageKey, columns.map((c) => c.key).join(',')])

  const visibleColumns = configs.filter((c) => c.visible)

  const toggleColumn = useCallback(
    (key: string) => {
      setConfigs((prev) => {
        const next = prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
        // Prevent hiding ALL columns
        if (next.every((c) => !c.visible)) return prev
        saveConfig(storageKey, next)
        return next
      })
    },
    [storageKey],
  )

  // --- Drag resize ---
  const dragRef = useRef<{
    key: string
    startX: number
    startWidth: number
  } | null>(null)

  const onResizeStart = useCallback(
    (key: string, e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const col = configs.find((c) => c.key === key)
      if (!col) return
      dragRef.current = { key, startX: e.clientX, startWidth: col.width }

      const onMouseMove = (ev: MouseEvent) => {
        if (!dragRef.current) return
        const isRTL = document.documentElement.dir === 'rtl'
        const rawDelta = ev.clientX - dragRef.current.startX
        const delta = isRTL ? -rawDelta : rawDelta
        const rawWidth = dragRef.current.startWidth + delta
        // Clamp at minWidth during drag — never go to 0 (avoids layout blink)
        const newWidth = Math.max(col.minWidth, rawWidth)
        setConfigs((prev) =>
          prev.map((c) => (c.key === dragRef.current!.key ? { ...c, width: newWidth } : c)),
        )
      }

      const onMouseUp = (ev: MouseEvent) => {
        document.removeEventListener('mousemove', onMouseMove)
        document.removeEventListener('mouseup', onMouseUp)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''

        if (!dragRef.current) return
        const isRTL = document.documentElement.dir === 'rtl'
        const rawDelta = ev.clientX - dragRef.current.startX
        const delta = isRTL ? -rawDelta : rawDelta
        const rawWidth = dragRef.current.startWidth + delta

        setConfigs((prev) => {
          let next = prev
          if (rawWidth <= col.minWidth) {
            // Hide the column — but prevent hiding ALL
            const candidate = prev.map((c) =>
              c.key === dragRef.current!.key ? { ...c, visible: false, width: col.minWidth } : c,
            )
            if (candidate.some((c) => c.visible)) {
              next = candidate
            }
          }
          saveConfig(storageKey, next)
          return next
        })
        dragRef.current = null
      }

      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
      document.addEventListener('mousemove', onMouseMove)
      document.addEventListener('mouseup', onMouseUp)
    },
    [configs, storageKey],
  )

  const resetWidths = useCallback(() => {
    // Build a lookup of defaultVisible from column defs
    const defaults: Record<string, boolean> = {}
    for (const col of columns) {
      defaults[col.key] = col.defaultVisible ?? true
    }
    setConfigs((prev) => {
      const next = prev.map((c) => ({ ...c, width: c.minWidth > DEFAULT_WIDTH ? c.minWidth : DEFAULT_WIDTH, visible: defaults[c.key] ?? true }))
      saveConfig(storageKey, next)
      return next
    })
  }, [storageKey, columns])

  return {
    columns: configs,
    visibleColumns,
    toggleColumn,
    onResizeStart,
    resetWidths,
  }
}
