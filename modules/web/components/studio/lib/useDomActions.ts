import { useCallback } from 'react'
import { useStudioStore, type StudioChange } from '@/stores/studio'
import type { StudioSelection } from '@/stores/studio'
import { toast } from 'sonner'

export function useDomActions(selection: StudioSelection | null) {
  const addChange = useStudioStore(s => s.addChange)
  const setSelection = useStudioStore(s => s.setSelection)

  const findElement = useCallback((): HTMLElement | null => {
    if (!selection) return null
    if (selection.elementId) {
      const found = document.querySelector(`[data-studio-id="${selection.elementId}"]`) as HTMLElement
      if (found) return found
    }
    if (selection.fieldName) return document.querySelector(`[data-field="${selection.fieldName}"]`) as HTMLElement
    if (selection.slotKey) return document.querySelector(`[data-slot="${selection.slotKey}"]`) as HTMLElement
    return null
  }, [selection])

  const applyStyle = useCallback((property: string, value: string) => {
    const el = findElement()
    if (el) (el.style as any)[property] = value
    if (selection) {
      addChange({ type: 'style', target: selection.elementId, operation: { op: 'set_style', target: selection.elementId, property, value } })
    }
  }, [findElement, addChange, selection])

  const editText = useCallback((text: string) => {
    const el = findElement()
    if (el) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      const node = walker.nextNode()
      if (node) node.textContent = text
    }
    if (selection) {
      addChange({ type: 'view', target: selection.elementId, operation: { op: 'set_text', target: selection.elementId, text } })
    }
  }, [findElement, addChange, selection])

  const setDomAttribute = useCallback((attr: string, value: any) => {
    const el = findElement()
    if (!el) return
    if (typeof value === 'boolean') {
      (el as any)[attr] = value
    } else {
      el.setAttribute(attr, String(value))
    }
  }, [findElement])

  const performAction = useCallback((action: 'hide' | 'duplicate' | 'remove' | 'move_up' | 'move_down' | 'reset') => {
    const el = findElement()
    if (!el || !selection) return

    const target = selection.elementId
    const viewId = selection.viewId || ''

    switch (action) {
      case 'hide':
        el.style.display = el.style.display === 'none' ? '' : 'none'
        toast.info(el.style.display === 'none' ? 'Hidden' : 'Shown')
        addChange({ type: 'style', target, operation: { op: 'toggle_visibility', target } })
        break
      case 'duplicate': {
        const clone = el.cloneNode(true) as HTMLElement
        clone.removeAttribute('data-studio-id')
        el.parentElement?.insertBefore(clone, el.nextSibling)
        addChange({ type: 'view', target: viewId, operation: { op: 'duplicate_element', target } })
        toast.success('Duplicated')
        break
      }
      case 'remove':
        el.remove()
        addChange({ type: 'view', target: viewId, operation: { op: 'remove_element', target } })
        setSelection(null)
        toast.success('Removed')
        break
      case 'move_up': {
        const prev = el.previousElementSibling
        if (prev) { el.parentElement?.insertBefore(el, prev); toast.info('Moved up') }
        addChange({ type: 'view', target: viewId, operation: { op: 'move_element', target, direction: 'up' } })
        break
      }
      case 'move_down': {
        const next = el.nextElementSibling
        if (next) { el.parentElement?.insertBefore(next, el); toast.info('Moved down') }
        addChange({ type: 'view', target: viewId, operation: { op: 'move_element', target, direction: 'down' } })
        break
      }
      case 'reset':
        el.removeAttribute('style')
        toast.info('Styles reset')
        break
    }
  }, [findElement, addChange, selection, setSelection])

  return { findElement, applyStyle, editText, setDomAttribute, performAction }
}
