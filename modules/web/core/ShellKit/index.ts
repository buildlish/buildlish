/**
 * Shell Kit — composable primitives for building admin shells.
 *
 * Public surface:
 *
 *   Primitives (drop-in components):
 *     - <Shell>              top-level layout container
 *     - <IconRail>           left icon strip
 *     - <ContextSidebar>     second column (sections + items)
 *     - <TopBar>             horizontal top strip with 3 slots
 *     - <WorkbenchHeader>    breadcrumb + view-type tabs + actions
 *     - <ViewToolbar>        per-view chip toolbar (filter/group/columns)
 *     - <Workbench>          content column wrapper
 *
 *   Subcomponents:
 *     - <Breadcrumb>           pre-styled breadcrumb for WorkbenchHeader
 *     - <ChipButton>           pill button used in ViewToolbar
 *     - <PrimaryChip>          accent-coloured variant of ChipButton
 *     - <ContextSidebarHeader> search+create header above sections
 *
 *   Registries (data-only, no rendering):
 *     - RailRegistry             register top-level icon-rail items
 *     - SidebarSectionRegistry   register per-rail sidebar sections
 *
 *   State:
 *     - useWorkbenchStore        active rail / sidebar / tab / toolbar state
 *
 *   Quickstart — composing a shell:
 *
 *     import { Shell, IconRail, ContextSidebar, TopBar, WorkbenchHeader,
 *              ViewToolbar, Workbench, WorkbenchBody, RailRegistry,
 *              SidebarSectionRegistry } from '@/core/ShellKit'
 *     import { Home, Calendar, Bot } from 'lucide-react'
 *
 *     RailRegistry.register({ id: 'home',    label: 'Home',    icon: Home,    sequence: 10 })
 *     RailRegistry.register({ id: 'planner', label: 'Planner', icon: Calendar, sequence: 20 })
 *     RailRegistry.register({ id: 'ai',      label: 'AI',      icon: Bot,     sequence: 30 })
 *
 *     SidebarSectionRegistry.register({
 *       id: 'home.inbox', railId: 'home', label: 'Home',
 *       items: [{ id: 'inbox', label: 'Inbox' }, { id: 'replies', label: 'Replies' }],
 *     })
 *
 *     export function MyShell() {
 *       return (
 *         <Shell>
 *           <IconRail />
 *           <ContextSidebar header={<MyHeader />} />
 *           <Workbench>
 *             <TopBar left={<MySearch />} right={<MyAvatar />} />
 *             <WorkbenchHeader tabs={[…]} actions={<MyActions />} />
 *             <ViewToolbar left={<MyChips />} right={<AddTaskButton />} />
 *             <WorkbenchBody><ActiveView /></WorkbenchBody>
 *           </Workbench>
 *         </Shell>
 *       )
 *     }
 */

export * from './primitives'
export * from './registries'
export * from './hooks'
