import React from 'react'
import { ComponentRegistry, type ResolveContext } from '@/core/ComponentRegistry'
import { cn } from '@/lib/utils'
import type { ViewSlotName } from './slots'

/**
 * <ViewSlot> — typed slot helper for view authors.
 *
 * Renders every component registered against a slot name in priority
 * order. Thin wrapper around ComponentRegistry.resolveSlot() that adds
 * typed slot names + spacing + a fallback child for empty slots.
 *
 *   <ViewSlot
 *     name={ViewSlots.LIST_TOOLBAR_LEFT}
 *     context={{ model: 'crm_leads' }}
 *     slotProps={{ filters, onChange }}
 *   />
 *
 * Modules inject content using the regular ComponentRegistry API:
 *
 *   ComponentRegistry.slot(ViewSlots.LIST_TOOLBAR_LEFT, MyExtraButton, {
 *     priority: 20,
 *     module: 'crm',
 *   })
 *
 * Or with model / persona scope (handled by ComponentRegistry's
 * 3-segment scope feature added in the Personas PR):
 *
 *   ComponentRegistry.slot('slot.view.list.toolbar.left:crm_leads', …)
 *   ComponentRegistry.slot('slot.view.list.toolbar.left:crm_leads:persona:sales_manager', …)
 */

export interface ViewSlotProps {
  /** Slot name — typically a constant from ViewSlots. Custom slots
   *  authored outside the kit can pass any string. */
  name: ViewSlotName | string
  /** Resolution context — `model`, `viewType`, `viewId`, `persona`. */
  context?: ResolveContext
  /** Props passed to every component injected into the slot. */
  slotProps?: Record<string, any>
  /** Optional className applied to the wrapper div. */
  className?: string
  /** Direction of the slot — affects nothing rendering-wise; reserved
   *  for future inspector tooling that wants to know if a slot is a
   *  row vs column. */
  layout?: 'row' | 'column' | 'inline'
  /** Rendered when zero components are registered for this slot. */
  fallback?: React.ReactNode
}

export const ViewSlot: React.FC<ViewSlotProps> = ({
  name,
  context,
  slotProps,
  className,
  layout = 'row',
  fallback = null,
}) => {
  const components = ComponentRegistry.resolveSlot(name, context)

  if (components.length === 0) return <>{fallback}</>

  return (
    <div
      className={cn(
        layout === 'row' && 'flex items-center gap-2',
        layout === 'column' && 'flex flex-col gap-2',
        layout === 'inline' && 'contents',
        className,
      )}
      data-view-slot={name}
    >
      {components.map((Component, i) => (
        <Component key={i} {...(slotProps || {})} />
      ))}
    </div>
  )
}
