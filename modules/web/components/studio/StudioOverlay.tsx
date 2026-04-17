import React, { useCallback, useEffect, useRef } from 'react'
import { useStudioStore } from '@/stores/studio'
import { StudioToolbar } from './StudioToolbar'
import { StudioPropertyPanel } from './StudioPropertyPanel'
import { StudioFieldPalette } from './StudioFieldPalette'

export function StudioOverlay() {
  const enabled = useStudioStore(s => s.enabled)
  const hoveredElement = useStudioStore(s => s.hoveredElement)
  const selection = useStudioStore(s => s.selection)
  const setHoveredElement = useStudioStore(s => s.setHoveredElement)
  const setSelection = useStudioStore(s => s.setSelection)
  const activeTool = useStudioStore(s => s.activeTool)

  // Throttle mousemove to ~60fps via rAF
  const rafId = useRef(0)
  const lastTarget = useRef<HTMLElement | null>(null)

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!enabled) return
    cancelAnimationFrame(rafId.current)
    rafId.current = requestAnimationFrame(() => {
      const target = e.target as HTMLElement
      if (target.closest('[data-studio-ui]')) { setHoveredElement(null); return }

      const el = findSelectableElement(target)
      if (el === lastTarget.current) return // Same element, skip
      lastTarget.current = el

      if (el) {
        const rect = el.getBoundingClientRect()
        if (rect.width < 8 || rect.height < 8) { setHoveredElement(null); return }
        setHoveredElement({ id: getElementLabel(el), rect })
      } else {
        setHoveredElement(null)
      }
    })
  }, [enabled, setHoveredElement])

  const setContext = useStudioStore(s => s.setContext)

  const handleClick = useCallback((e: MouseEvent) => {
    if (!enabled) return
    const target = e.target as HTMLElement
    if (target.closest('[data-studio-ui]')) return

    const el = findSelectableElement(target)
    if (!el) { setSelection(null); return }

    e.preventDefault()
    e.stopPropagation()

    const rect = el.getBoundingClientRect()
    const info = extractElementInfo(el)

    // Auto-update studio context when we detect model/view from clicked element
    if (info.model || info.viewId) {
      setContext(info.model || null, info.viewId || null, info.viewType || null)
    }

    setSelection({
      elementId: info.id,
      elementType: info.type as any,
      model: info.model,
      viewId: info.viewId,
      viewType: info.viewType,
      fieldName: info.fieldName,
      slotKey: info.slotKey,
      componentKey: info.componentKey,
      rect,
      config: info.config,
    })
  }, [enabled, setSelection, setContext])

  useEffect(() => {
    if (enabled) {
      document.addEventListener('mousemove', handleMouseMove, true)
      document.addEventListener('click', handleClick, true)
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove, true)
      document.removeEventListener('click', handleClick, true)
      cancelAnimationFrame(rafId.current)
      lastTarget.current = null
    }
  }, [enabled, handleMouseMove, handleClick])

  if (!enabled) return null

  return (
    <>
      {/* Hover highlight */}
      {hoveredElement && !selection && (
        <div
          data-studio-ui
          className="pointer-events-none fixed z-[9998] border-2 border-blue-400/60 rounded-md transition-all duration-75"
          style={{
            top: hoveredElement.rect.top - 2,
            left: hoveredElement.rect.left - 2,
            width: hoveredElement.rect.width + 4,
            height: hoveredElement.rect.height + 4,
          }}
        >
          {hoveredElement.id && (
            <div className="absolute -top-5 left-0 px-1.5 py-0.5 bg-blue-500 text-white text-[9px] font-medium rounded-t-sm whitespace-nowrap max-w-[250px] truncate">
              {hoveredElement.id}
            </div>
          )}
        </div>
      )}

      {/* Selection highlight */}
      {selection?.rect && (
        <div
          data-studio-ui
          className="pointer-events-none fixed z-[9998] border-2 border-violet-500 rounded-md shadow-lg shadow-violet-500/20"
          style={{
            top: selection.rect.top - 2,
            left: selection.rect.left - 2,
            width: selection.rect.width + 4,
            height: selection.rect.height + 4,
          }}
        >
          <div className="absolute -top-5 left-0 px-1.5 py-0.5 bg-violet-500 text-white text-[9px] font-medium rounded-t-sm whitespace-nowrap max-w-[300px] truncate">
            {selection.elementType}: {selection.fieldName || selection.slotKey || selection.componentKey || selection.elementId}
          </div>
        </div>
      )}

      <StudioToolbar />
      {selection && <StudioPropertyPanel />}
      {activeTool === 'add_field' && <StudioFieldPalette />}

      <div
        data-studio-ui
        className="fixed inset-0 z-[9990] pointer-events-none bg-violet-500/[0.02]"
      />
    </>
  )
}

// ── Element Detection ──────────────────────────────────────────────────

/**
 * SELECTABLE ELEMENTS — Tags that are meaningful interactive/visual components.
 * Studio can select ANY of these, not just ones with data-studio-* attributes.
 */
const SELECTABLE_TAGS = new Set([
  'BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'IMG', 'SVG', 'VIDEO', 'AUDIO', 'IFRAME',
  'TABLE', 'TH', 'TD', 'TR',
  'LABEL', 'FORM', 'NAV', 'HEADER', 'FOOTER', 'MAIN', 'SECTION', 'ARTICLE', 'ASIDE',
])

/**
 * Roles that make a div interactive/meaningful.
 */
const SELECTABLE_ROLES = new Set([
  'button', 'link', 'tab', 'tabpanel', 'menu', 'menuitem', 'menubar',
  'dialog', 'alertdialog', 'toolbar', 'navigation', 'banner', 'complementary',
  'checkbox', 'radio', 'switch', 'slider', 'combobox', 'listbox', 'option',
  'grid', 'gridcell', 'row', 'columnheader', 'rowheader',
])

/**
 * Find the nearest selectable element from the event target.
 * Priority: data-studio-* attributes > interactive elements > meaningful containers.
 */
function findSelectableElement(el: HTMLElement | null): HTMLElement | null {
  if (!el) return null

  // Walk up the tree to find something meaningful
  let current: HTMLElement | null = el
  let bestCandidate: HTMLElement | null = null

  for (let depth = 0; current && depth < 15; depth++) {
    if (current.hasAttribute('data-studio-ui')) return null

    // Priority 1: explicit studio attributes (richest editing)
    if (
      current.hasAttribute('data-studio-id') ||
      current.hasAttribute('data-field') ||
      current.hasAttribute('data-slot') ||
      current.hasAttribute('data-component-key')
    ) {
      return current
    }

    // Priority 2: interactive/semantic HTML elements
    if (!bestCandidate) {
      const tag = current.tagName
      const role = current.getAttribute('role')

      if (SELECTABLE_TAGS.has(tag)) {
        bestCandidate = current
      } else if (role && SELECTABLE_ROLES.has(role)) {
        bestCandidate = current
      } else if (current.onclick || current.hasAttribute('tabindex')) {
        bestCandidate = current
      } else if (tag === 'DIV' || tag === 'SPAN') {
        // Select divs/spans that have meaningful classes or content
        const cls = current.className || ''
        if (
          cls.includes('card') || cls.includes('badge') || cls.includes('alert') ||
          cls.includes('btn') || cls.includes('toolbar') || cls.includes('sidebar') ||
          cls.includes('header') || cls.includes('footer') || cls.includes('panel') ||
          cls.includes('tab') || cls.includes('menu') || cls.includes('nav') ||
          cls.includes('modal') || cls.includes('dialog') || cls.includes('toast') ||
          cls.includes('widget') || cls.includes('field') || cls.includes('group') ||
          current.getAttribute('data-state') !== null ||
          current.getAttribute('data-radix') !== null
        ) {
          bestCandidate = current
        }
      }
    }

    current = current.parentElement
  }

  return bestCandidate
}

/**
 * Get a human-readable label for any DOM element.
 */
function getElementLabel(el: HTMLElement): string {
  // Studio-attributed elements get their ID
  const studioId = el.getAttribute('data-studio-id')
  if (studioId) return studioId

  const field = el.getAttribute('data-field')
  if (field) return `field: ${field}`

  const slot = el.getAttribute('data-slot')
  if (slot) return `slot: ${slot}`

  const compKey = el.getAttribute('data-component-key')
  if (compKey) return compKey

  // For native elements, build a descriptive label
  const tag = el.tagName.toLowerCase()
  const role = el.getAttribute('role')
  const ariaLabel = el.getAttribute('aria-label')
  const title = el.getAttribute('title')
  const text = el.textContent?.trim().slice(0, 30)
  const id = el.id
  const name = el.getAttribute('name')

  if (ariaLabel) return `${tag}: ${ariaLabel}`
  if (title) return `${tag}: ${title}`
  if (id) return `${tag}#${id}`
  if (name) return `${tag}[${name}]`
  if (role) return `${tag}[role=${role}]`
  if (tag === 'button' || tag === 'a') return `${tag}: ${text || '(empty)'}`
  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    const type = el.getAttribute('type') || tag
    const placeholder = el.getAttribute('placeholder')
    return `${type}: ${placeholder || name || '(input)'}`
  }
  if (tag === 'img') return `img: ${el.getAttribute('alt') || el.getAttribute('src')?.split('/').pop() || '(image)'}`
  if (['h1','h2','h3','h4','h5','h6'].includes(tag)) return `${tag}: ${text || ''}`

  // Generic element — use class hints
  const cls = el.className
  if (typeof cls === 'string') {
    const meaningful = cls.split(/\s+/).find(c =>
      !c.startsWith('_') && !c.includes(':') && c.length > 2 && c.length < 30 &&
      !/^(flex|grid|p-|m-|w-|h-|text-|bg-|border|rounded|shadow|gap|space|overflow|min|max|absolute|relative|fixed|z-)/.test(c)
    )
    if (meaningful) return `${tag}.${meaningful}`
  }

  return tag
}

/**
 * Extract structured info from any selected element.
 */
function extractElementInfo(el: HTMLElement): {
  id: string; type: string; model?: string; viewId?: string; viewType?: string;
  fieldName?: string; slotKey?: string; componentKey?: string; config: Record<string, any>
} {
  // Studio-attributed element — rich info
  const studioId = el.getAttribute('data-studio-id')
  if (studioId) {
    const configStr = el.getAttribute('data-studio-config')
    return {
      id: studioId,
      type: el.getAttribute('data-studio-type') || 'component',
      model: el.getAttribute('data-model') || el.closest('[data-model]')?.getAttribute('data-model') || undefined,
      viewId: el.getAttribute('data-view-id') || el.closest('[data-view-id]')?.getAttribute('data-view-id') || undefined,
      viewType: el.getAttribute('data-view-type') || el.closest('[data-view-type]')?.getAttribute('data-view-type') || undefined,
      fieldName: el.getAttribute('data-field') || undefined,
      slotKey: el.getAttribute('data-slot') || undefined,
      componentKey: el.getAttribute('data-component-key') || undefined,
      config: configStr ? (() => { try { return JSON.parse(configStr) } catch { return {} } })() : {},
    }
  }

  // Native element — infer what we can
  const tag = el.tagName.toLowerCase()
  const label = getElementLabel(el)
  const model = el.closest('[data-model]')?.getAttribute('data-model') || undefined
  const viewId = el.closest('[data-view-id]')?.getAttribute('data-view-id') || undefined

  const config: Record<string, any> = {
    tag,
    id: el.id || undefined,
    className: el.className || undefined,
    text: el.textContent?.trim().slice(0, 100) || undefined,
    role: el.getAttribute('role') || undefined,
  }

  // Infer type from tag/role
  let type = 'element'
  if (tag === 'button' || el.getAttribute('role') === 'button') type = 'action'
  else if (tag === 'input' || tag === 'select' || tag === 'textarea') type = 'field'
  else if (tag === 'a') type = 'action'
  else if (['h1','h2','h3','h4','h5','h6'].includes(tag)) type = 'component'
  else if (tag === 'img' || tag === 'svg') type = 'widget'
  else if (tag === 'table' || tag === 'tr' || tag === 'td') type = 'component'
  else if (tag === 'nav' || tag === 'header' || tag === 'footer') type = 'layout'

  // Collect editable attributes
  if (tag === 'button' || tag === 'a') {
    config.text = el.textContent?.trim() || ''
    config.disabled = (el as HTMLButtonElement).disabled
    config.href = el.getAttribute('href') || undefined
  }
  if (tag === 'input') {
    config.type = el.getAttribute('type') || 'text'
    config.placeholder = el.getAttribute('placeholder') || ''
    config.value = (el as HTMLInputElement).value
    config.disabled = (el as HTMLInputElement).disabled
    config.required = (el as HTMLInputElement).required
  }
  if (tag === 'img') {
    config.src = el.getAttribute('src') || ''
    config.alt = el.getAttribute('alt') || ''
  }

  return {
    id: label,
    type,
    model,
    viewId,
    config,
  }
}
