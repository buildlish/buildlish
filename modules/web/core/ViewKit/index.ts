/**
 * View Kit — first-class registry + slot vocabulary for view types.
 *
 * Public surface:
 *
 *   Registry:
 *     - ViewTypeRegistry         the underlying registry instance
 *     - registerViewType(reg)    SDK alias for ViewTypeRegistry.register
 *     - canonicalViewId(id)      strip the optional `view.` prefix
 *
 *   Slots:
 *     - ViewSlots                typed constant map of every documented slot
 *     - slotsForViewType(type)   list slots for a given view type
 *     - <ViewSlot>               typed slot helper for view authors
 *
 *   Primitives for shells:
 *     - <ActiveView>             connect a shell to ViewRenderer via workbench store
 *
 *   Defaults:
 *     - registerBuiltinViewTypes()   call once at boot to migrate the 14
 *                                    built-in views into ViewTypeRegistry
 *
 *   Quickstart — ship a new view type:
 *
 *     // modules/<your-module>/views/BentoView.tsx
 *     import { registerViewType } from '@/core/ViewKit'
 *
 *     export function BentoView(props) { … }
 *
 *     registerViewType({
 *       id: 'bento',
 *       label: 'Bento',
 *       icon: 'grid-3x3',
 *       component: BentoView,
 *       capabilities: { searchable: true, canBeDefault: true },
 *       slots: ['slot.view.bento.card', 'slot.view.bento.toolbar'],
 *     })
 *
 *   Any View definition can now use `type: 'bento'` and the ViewRenderer
 *   picks up your component automatically.
 *
 *   Inject into a slot from anywhere:
 *
 *     ComponentRegistry.slot(ViewSlots.LIST_TOOLBAR_LEFT, MyButton, {
 *       priority: 20, module: 'crm',
 *     })
 *
 *   And inside any view component:
 *
 *     <ViewSlot
 *       name={ViewSlots.LIST_TOOLBAR_LEFT}
 *       context={{ model: definition.model }}
 *       slotProps={{ filters, onChange }}
 *     />
 */

export { ViewTypeRegistry, registerViewType, canonicalViewId } from './ViewTypeRegistry'
export type { ViewTypeRegistration, ViewTypeCapabilities } from './ViewTypeRegistry'

export { ViewSlot } from './ViewSlot'
export type { ViewSlotProps } from './ViewSlot'

export { ViewSlots, slotsForViewType } from './slots'
export type { ViewSlotName } from './slots'

export { ActiveView } from './ActiveView'
export type { ActiveViewProps, ActiveViewResolution } from './ActiveView'

export { registerBuiltinViewTypes } from './viewTypeDefaults'
