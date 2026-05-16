/**
 * CustomizationPanel — the single, unified UI where users customize ANY
 * component in the system. Sliding sheet from the right edge with three
 * tabs:
 *
 *   • Manifests — list of all saved customizations (activate/deactivate/delete)
 *   • Editor    — visual editor for the current draft (the heart of the panel)
 *   • Inspect   — every registered component & slot, click to start editing
 *
 * All editing is no-code: pick a component → pick an operation
 * (replace / extend / restyle / inject / hide / props) → fill in fields →
 * save. The result is a CustomizationManifest stored in the DB.
 */
import React, { useMemo } from 'react'
import { useCustomizationStore } from '@/stores/customization'
import { useToken } from '@/core/AppContext'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { VariantLibrary } from '@/core/customization'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import {
  Sparkles, Layers, Save, X, Plus, Trash2, Search, Edit3,
  Copy, Power, ChevronRight, Wand2, Replace, Box, EyeOff,
} from 'lucide-react'
import { OperationEditor } from './OperationEditor'

export function CustomizationPanel() {
  const token = useToken() || ''
  const open = useCustomizationStore((s) => s.panelOpen)
  const setPanelOpen = useCustomizationStore((s) => s.setPanelOpen)
  const manifests = useCustomizationStore((s) => s.manifests)
  const draft = useCustomizationStore((s) => s.draft)
  const startDraft = useCustomizationStore((s) => s.startDraft)
  const cancelDraft = useCustomizationStore((s) => s.cancelDraft)
  const saveDraft = useCustomizationStore((s) => s.saveDraft)
  const deleteManifest = useCustomizationStore((s) => s.deleteManifest)
  const toggleManifest = useCustomizationStore((s) => s.toggleManifest)
  const updateDraft = useCustomizationStore((s) => s.updateDraft)
  const addDraftOp = useCustomizationStore((s) => s.addDraftOp)
  const removeDraftOp = useCustomizationStore((s) => s.removeDraftOp)
  const syncing = useCustomizationStore((s) => s.syncing)

  const activeTab = draft ? 'editor' : 'manifests'

  const handleSave = async () => {
    try {
      await saveDraft(token)
      toast.success('Customization saved')
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customization? This cannot be undone.')) return
    try {
      await deleteManifest(token, id)
      toast.success('Customization deleted')
    } catch (err: any) {
      toast.error(`Delete failed: ${err.message}`)
    }
  }

  return (
    <Sheet open={open} onOpenChange={setPanelOpen}>
      <SheetContent side="right" className="w-[480px] sm:w-[560px] !max-w-[560px] p-0 flex flex-col">
        <SheetHeader className="px-4 py-3 border-b">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <SheetTitle className="text-sm font-semibold">Customize UI</SheetTitle>
          </div>
          <SheetDescription className="text-xs">
            Replace, extend, restyle, or hide any component. Saved customizations are scoped
            per tenant, role, or user — no code required.
          </SheetDescription>
        </SheetHeader>

        <Tabs value={activeTab} className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid grid-cols-3 mx-4 mt-3">
            <TabsTrigger
              value="manifests"
              onClick={() => cancelDraft()}
              className="text-xs"
            >
              <Layers className="h-3.5 w-3.5 mr-1.5" />
              Manifests
              {manifests.length > 0 && (
                <Badge variant="secondary" className="ms-1.5 h-4 px-1 text-[10px]">
                  {manifests.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="editor" disabled={!draft} className="text-xs">
              <Edit3 className="h-3.5 w-3.5 mr-1.5" />
              Editor
            </TabsTrigger>
            <TabsTrigger
              value="inspect"
              onClick={() => cancelDraft()}
              className="text-xs"
            >
              <Search className="h-3.5 w-3.5 mr-1.5" />
              Inspect
            </TabsTrigger>
          </TabsList>

          {/* ── Manifests tab ── */}
          <TabsContent value="manifests" className="flex-1 min-h-0 mt-3">
            <div className="px-4 pb-2 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Active customizations layered by priority
              </p>
              <Button size="sm" variant="outline" onClick={() => startDraft()} className="h-7">
                <Plus className="h-3.5 w-3.5 mr-1" />
                New
              </Button>
            </div>
            <ScrollArea className="flex-1 h-[calc(100vh-200px)]">
              <div className="px-4 pb-4 space-y-2">
                {manifests.length === 0 && (
                  <EmptyState onCreate={() => startDraft()} />
                )}
                {manifests
                  .slice()
                  .sort((a, b) => b.priority - a.priority)
                  .map((m) => (
                    <ManifestRow
                      key={m.id}
                      manifest={m}
                      onEdit={() => startDraft({ id: m.id })}
                      onToggle={() => toggleManifest(token, m.id)}
                      onDelete={() => handleDelete(m.id)}
                      onDuplicate={() =>
                        startDraft({
                          ...m,
                          id: `draft-${Date.now()}`,
                          name: `${m.name} (copy)`,
                        })
                      }
                    />
                  ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* ── Editor tab ── */}
          <TabsContent value="editor" className="flex-1 min-h-0 mt-3 flex flex-col">
            {draft && (
              <>
                <ScrollArea className="flex-1 h-[calc(100vh-260px)]">
                  <div className="px-4 pb-4 space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium">Name</label>
                      <Input
                        value={draft.name}
                        onChange={(e) => updateDraft({ name: e.target.value })}
                        placeholder="My customization"
                        className="h-8 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <label className="text-xs font-medium">Priority</label>
                        <Input
                          type="number"
                          value={draft.priority}
                          onChange={(e) =>
                            updateDraft({ priority: Number(e.target.value) || 0 })
                          }
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium">Active</label>
                        <div className="h-8 flex items-center">
                          <Switch
                            checked={draft.active}
                            onCheckedChange={(checked) => updateDraft({ active: checked })}
                          />
                        </div>
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Operations ({draft.operations.length})
                        </h3>
                        <AddOperationButton onAdd={addDraftOp} />
                      </div>

                      {draft.operations.length === 0 && (
                        <div className="text-xs text-muted-foreground py-6 text-center border border-dashed rounded-md">
                          No operations yet. Use the buttons above to add one.
                        </div>
                      )}

                      <div className="space-y-2">
                        {draft.operations.map((op, i) => (
                          <OperationEditor
                            key={i}
                            op={op}
                            onChange={(next) =>
                              useCustomizationStore.getState().updateDraftOp(i, next)
                            }
                            onRemove={() => removeDraftOp(i)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </ScrollArea>

                <div className="px-4 py-3 border-t flex items-center justify-end gap-2 bg-muted/30">
                  <Button size="sm" variant="ghost" onClick={cancelDraft}>
                    <X className="h-3.5 w-3.5 mr-1" />
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleSave} disabled={syncing}>
                    <Save className="h-3.5 w-3.5 mr-1" />
                    {syncing ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </>
            )}
          </TabsContent>

          {/* ── Inspect tab ── */}
          <TabsContent value="inspect" className="flex-1 min-h-0 mt-3">
            <InspectPanel
              onCustomize={(key, scope) =>
                startDraft({
                  name: `Override ${key}${scope ? ` for ${scope}` : ''}`,
                  operations: [
                    {
                      op: 'replace',
                      key,
                      scope,
                      variant: 'default',
                    } as any,
                  ],
                })
              }
            />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}

// ─── Manifest row ──────────────────────────────────────────

function ManifestRow({
  manifest,
  onEdit,
  onToggle,
  onDelete,
  onDuplicate,
}: {
  manifest: any
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
  onDuplicate: () => void
}) {
  return (
    <div className="rounded-md border bg-card p-3 hover:bg-accent/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <button onClick={onEdit} className="text-start flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium truncate">{manifest.name}</p>
            <Badge variant="outline" className="text-[10px] h-4 px-1">
              p{manifest.priority}
            </Badge>
            {!manifest.active && (
              <Badge variant="secondary" className="text-[10px] h-4 px-1">
                paused
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {manifest.operations.length} operation{manifest.operations.length === 1 ? '' : 's'}
            {manifest.appliesTo?.moduleCode && ` · ${manifest.appliesTo.moduleCode}`}
            {manifest.appliesTo?.companyId && ` · company`}
            {manifest.appliesTo?.userId && ` · user`}
          </p>
        </button>
        <div className="flex items-center gap-0.5 shrink-0">
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onToggle} title={manifest.active ? 'Deactivate' : 'Activate'}>
            <Power className={`h-3.5 w-3.5 ${manifest.active ? 'text-success' : 'text-muted-foreground'}`} />
          </Button>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onDuplicate} title="Duplicate">
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={onDelete} title="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Empty state ───────────────────────────────────────────

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="empty-state">
      <Wand2 className="empty-state-icon" />
      <h4 className="empty-state-title">No customizations yet</h4>
      <p className="empty-state-description mb-4">
        Customize any component without writing code. Replace, extend, restyle, or inject —
        everything is stored as a portable JSON manifest.
      </p>
      <Button size="sm" onClick={onCreate}>
        <Plus className="h-3.5 w-3.5 mr-1" />
        Create first customization
      </Button>
    </div>
  )
}

// ─── Add operation button ──────────────────────────────────

function AddOperationButton({ onAdd }: { onAdd: (op: any) => void }) {
  const OPERATIONS = [
    { type: 'replace',       icon: Replace,  label: 'Replace component',  desc: 'Swap with a variant or custom component' },
    { type: 'extend',        icon: Layers,   label: 'Extend (wrap)',      desc: 'Wrap with banner, tooltip, badge, etc.' },
    { type: 'classOverride', icon: Sparkles, label: 'Override CSS',       desc: 'Add or replace Tailwind classes' },
    { type: 'slot',          icon: Plus,     label: 'Inject into slot',   desc: 'Add components to named slots' },
    { type: 'propsOverride', icon: Edit3,    label: 'Override props',     desc: 'Change default props for a component' },
    { type: 'hide',          icon: EyeOff,   label: 'Hide component',     desc: 'Completely hide for this scope' },
    { type: 'styleVar',      icon: Box,      label: 'Theme variables',    desc: 'Override CSS variables for a scope' },
  ]

  const [open, setOpen] = React.useState(false)

  return (
    <div className="relative">
      <Button size="sm" variant="outline" className="h-7" onClick={() => setOpen(!open)}>
        <Plus className="h-3.5 w-3.5 mr-1" />
        Add operation
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-9 z-50 w-72 rounded-md border bg-popover shadow-lg p-1">
            {OPERATIONS.map((opt) => {
              const Icon = opt.icon
              return (
                <button
                  key={opt.type}
                  onClick={() => {
                    onAdd(opDefault(opt.type))
                    setOpen(false)
                  }}
                  className="w-full text-start px-2 py-1.5 rounded-md hover:bg-accent transition-colors flex items-start gap-2"
                >
                  <Icon className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium">{opt.label}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{opt.desc}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function opDefault(type: string): any {
  switch (type) {
    case 'replace':       return { op: 'replace', key: '', variant: 'default' }
    case 'extend':        return { op: 'extend', key: '', wrapper: { type: 'banner', message: 'Heads up', variant: 'info' } }
    case 'classOverride': return { op: 'classOverride', key: '', mode: 'add', classes: '' }
    case 'slot':          return { op: 'slot', slotName: '', variant: 'default' }
    case 'propsOverride': return { op: 'propsOverride', key: '', props: {} }
    case 'hide':          return { op: 'hide', key: '' }
    case 'styleVar':      return { op: 'styleVar', vars: {} }
    default:              return { op: 'replace', key: '', variant: 'default' }
  }
}

// ─── Inspect panel ─────────────────────────────────────────

function InspectPanel({ onCustomize }: { onCustomize: (key: string, scope?: string) => void }) {
  const [filter, setFilter] = React.useState('')
  const inspection = useMemo(() => ComponentRegistry.inspectAll(), [])
  const filtered = inspection.filter((e) =>
    !filter || e.key.toLowerCase().includes(filter.toLowerCase())
  )

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pb-2">
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter component keys…"
          className="h-8 text-xs"
        />
        <p className="text-[11px] text-muted-foreground mt-1.5">
          {filtered.length} of {inspection.length} components · click any to customize
        </p>
      </div>
      <ScrollArea className="flex-1 h-[calc(100vh-220px)]">
        <div className="px-4 pb-4 space-y-1">
          {filtered.map((entry) => {
            const variantCount = VariantLibrary.listForKey(entry.key).length
            const [baseKey, scope] = entry.key.split(':')
            return (
              <button
                key={entry.key}
                onClick={() => onCustomize(baseKey!, scope)}
                className="w-full text-start px-2 py-1.5 rounded-md hover:bg-accent transition-colors flex items-center gap-2 group"
              >
                <Box className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <code className="text-xs flex-1 truncate font-mono">{baseKey}</code>
                {scope && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1 font-mono">
                    {scope}
                  </Badge>
                )}
                {entry.overrides.length > 0 && (
                  <Badge className="text-[10px] h-4 px-1" title={`${entry.overrides.length} override(s)`}>
                    {entry.overrides.length}
                  </Badge>
                )}
                {variantCount > 0 && (
                  <Badge variant="secondary" className="text-[10px] h-4 px-1" title={`${variantCount} variant(s)`}>
                    {variantCount}v
                  </Badge>
                )}
                <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}
