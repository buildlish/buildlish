import { useCallback, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Card } from '@/components/ui/card'
import {
  PlusIcon, Trash2Icon, GripVerticalIcon, ChevronDownIcon, ChevronRightIcon,
  FileTextIcon, TableIcon, TypeIcon, MinusIcon, ScissorsIcon,
  PenToolIcon, ColumnsIcon, InfoIcon, HashIcon, CodeIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Section types matching packages/core/src/reporting/document-types.ts ──

interface DocumentSection {
  type: string
  [key: string]: any
}

interface DocumentTemplateDefinition {
  type: 'document'
  sections: DocumentSection[]
  context: Record<string, string>
  watermark?: { field: string; values: string[] }
  currency?: { field: string }
  defaultPaperSize?: string
  orientation?: 'portrait' | 'landscape'
}

interface DocumentEditorProps {
  value: DocumentTemplateDefinition
  onChange: (value: DocumentTemplateDefinition) => void
  modelFields?: { name: string; type: string; label?: string }[]
}

const SECTION_TYPES = [
  { type: 'header', label: 'Header', icon: FileTextIcon, description: 'Company logo & letterhead' },
  { type: 'document_info', label: 'Document Info', icon: InfoIcon, description: 'Title, date, reference fields' },
  { type: 'parties', label: 'Parties', icon: ColumnsIcon, description: 'Bill To / Ship To columns' },
  { type: 'table', label: 'Data Table', icon: TableIcon, description: 'Line items from relation' },
  { type: 'totals', label: 'Totals', icon: HashIcon, description: 'Summary totals (subtotal, tax, total)' },
  { type: 'text', label: 'Text Block', icon: TypeIcon, description: 'Plain text with formatting' },
  { type: 'html', label: 'HTML Block', icon: CodeIcon, description: 'Rich HTML content' },
  { type: 'spacer', label: 'Spacer', icon: MinusIcon, description: 'Vertical spacing' },
  { type: 'page_break', label: 'Page Break', icon: ScissorsIcon, description: 'Force new page' },
  { type: 'signature', label: 'Signature', icon: PenToolIcon, description: 'Signature block with columns' },
]

function createDefaultSection(type: string): DocumentSection {
  switch (type) {
    case 'header':
      return { type: 'header', showLogo: true, showCompanyDetails: true, accentColor: '#2563eb' }
    case 'document_info':
      return { type: 'document_info', title: 'Document Title', fields: [{ label: 'Date', value: '{record.date}' }, { label: 'Reference', value: '{record.name}' }] }
    case 'parties':
      return { type: 'parties', columns: [{ title: 'Bill To', lines: ['{customer.name}', '{customer.address}'] }, { title: 'Ship To', lines: ['{customer.name}', '{customer.address}'] }] }
    case 'table':
      return { type: 'table', source: 'lines', columns: [{ field: 'name', label: 'Description', width: 50 }, { field: 'quantity', label: 'Qty', width: 15, align: 'right' }, { field: 'unitPrice', label: 'Unit Price', width: 15, align: 'right', format: 'currency' }, { field: 'subtotal', label: 'Subtotal', width: 20, align: 'right', format: 'currency' }], showRowNumbers: false, headerBgColor: '#f3f4f6' }
    case 'totals':
      return { type: 'totals', rows: [{ label: 'Subtotal', value: '{record.subtotal}' }, { label: 'Tax', value: '{record.tax}' }, { label: 'Total', value: '{record.total}', bold: true }] }
    case 'text':
      return { type: 'text', content: 'Enter text here...', fontSize: 10, bold: false, align: 'left' }
    case 'html':
      return { type: 'html', content: '<p>HTML content</p>' }
    case 'spacer':
      return { type: 'spacer', height: 10 }
    case 'page_break':
      return { type: 'page_break' }
    case 'signature':
      return { type: 'signature', columns: [{ label: 'Authorized By', showLine: true }, { label: 'Received By', showLine: true }] }
    default:
      return { type }
  }
}

function createDefaultTemplate(): DocumentTemplateDefinition {
  return {
    type: 'document',
    sections: [
      createDefaultSection('header'),
      createDefaultSection('document_info'),
      createDefaultSection('parties'),
      createDefaultSection('table'),
      createDefaultSection('totals'),
      createDefaultSection('text'),
      createDefaultSection('signature'),
    ],
    context: {},
    defaultPaperSize: 'A4',
    orientation: 'portrait',
  }
}

export function DocumentEditor({ value, onChange, modelFields = [] }: DocumentEditorProps) {
  const template = value?.sections ? value : createDefaultTemplate()
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [collapsedSections, setCollapsedSections] = useState<Set<number>>(new Set())

  const updateTemplate = useCallback((updater: (t: DocumentTemplateDefinition) => DocumentTemplateDefinition) => {
    onChange(updater(template))
  }, [template, onChange])

  const updateSection = useCallback((idx: number, updates: Partial<DocumentSection>) => {
    updateTemplate(t => ({
      ...t,
      sections: t.sections.map((s, i) => i === idx ? { ...s, ...updates } : s),
    }))
  }, [updateTemplate])

  const addSection = useCallback((type: string) => {
    const newSection = createDefaultSection(type)
    updateTemplate(t => ({
      ...t,
      sections: [...t.sections, newSection],
    }))
    setSelectedIdx(template.sections.length)
  }, [updateTemplate, template.sections.length])

  const removeSection = useCallback((idx: number) => {
    updateTemplate(t => ({
      ...t,
      sections: t.sections.filter((_, i) => i !== idx),
    }))
    if (selectedIdx === idx) setSelectedIdx(null)
    else if (selectedIdx !== null && selectedIdx > idx) setSelectedIdx(selectedIdx - 1)
  }, [updateTemplate, selectedIdx])

  const moveSection = useCallback((idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= template.sections.length) return
    updateTemplate(t => {
      const sections = [...t.sections]
      const temp = sections[idx]!
      sections[idx] = sections[newIdx]!
      sections[newIdx] = temp
      return { ...t, sections }
    })
    setSelectedIdx(newIdx)
  }, [updateTemplate, template.sections.length])

  const toggleCollapse = useCallback((idx: number) => {
    setCollapsedSections(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }, [])

  const selected = selectedIdx !== null ? template.sections[selectedIdx] : null
  const sectionMeta = selected ? SECTION_TYPES.find(s => s.type === selected.type) : null

  return (
    <div className="flex h-full bg-background">
      {/* ── Left: Section List + Add ── */}
      <div className="w-64 border-r flex flex-col shrink-0">
        <div className="p-3 border-b">
          <h3 className="text-sm font-medium">Sections</h3>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {template.sections.map((section, idx) => {
              const meta = SECTION_TYPES.find(s => s.type === section.type)
              const Icon = meta?.icon || FileTextIcon
              const isCollapsed = collapsedSections.has(idx)
              return (
                <div
                  key={idx}
                  className={cn(
                    'flex items-center gap-2 px-2 py-1.5 rounded-md text-sm cursor-pointer group',
                    selectedIdx === idx ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
                  )}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <GripVerticalIcon className="h-3 w-3 text-muted-foreground shrink-0" />
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="flex-1 truncate">{meta?.label || section.type}</span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                    <Button
                      variant="ghost" size="icon" className="h-5 w-5"
                      onClick={(e) => { e.stopPropagation(); moveSection(idx, -1) }}
                      disabled={idx === 0}
                    >
                      <ChevronRightIcon className="h-3 w-3 -rotate-90" />
                    </Button>
                    <Button
                      variant="ghost" size="icon" className="h-5 w-5"
                      onClick={(e) => { e.stopPropagation(); moveSection(idx, 1) }}
                      disabled={idx === template.sections.length - 1}
                    >
                      <ChevronRightIcon className="h-3 w-3 rotate-90" />
                    </Button>
                    <Button
                      variant="ghost" size="icon" className="h-5 w-5 text-destructive"
                      onClick={(e) => { e.stopPropagation(); removeSection(idx) }}
                    >
                      <Trash2Icon className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </ScrollArea>

        {/* Add section */}
        <div className="p-2 border-t">
          <Select onValueChange={(type) => addSection(type)}>
            <SelectTrigger className="h-8 text-xs">
              <PlusIcon className="h-3 w-3 mr-1" />
              <span>Add Section</span>
            </SelectTrigger>
            <SelectContent>
              {SECTION_TYPES.map(s => (
                <SelectItem key={s.type} value={s.type}>
                  <div className="flex items-center gap-2">
                    <s.icon className="h-3.5 w-3.5" />
                    <span>{s.label}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Center: Preview ── */}
      <div className="flex-1 overflow-auto bg-muted/30 flex justify-center p-6">
        <div className="w-[600px] bg-white shadow-sm border rounded-sm p-8 space-y-4 self-start">
          {template.sections.length === 0 && (
            <div className="text-center text-muted-foreground py-20 text-sm">
              Add sections from the left panel to build your document template
            </div>
          )}
          {template.sections.map((section, idx) => (
            <div
              key={idx}
              className={cn(
                'relative rounded-sm transition-colors cursor-pointer',
                selectedIdx === idx ? 'ring-2 ring-blue-500 ring-offset-2' : 'hover:ring-1 hover:ring-muted-foreground/20',
              )}
              onClick={() => setSelectedIdx(idx)}
            >
              <SectionPreview section={section} />
            </div>
          ))}
        </div>
      </div>

      {/* ── Right: Properties ── */}
      <div className="w-72 border-l flex flex-col shrink-0">
        <div className="p-3 border-b">
          <h3 className="text-sm font-medium">
            {selected ? (sectionMeta?.label || selected.type) : 'Properties'}
          </h3>
          {sectionMeta && <p className="text-xs text-muted-foreground mt-0.5">{sectionMeta.description}</p>}
        </div>
        <ScrollArea className="flex-1">
          <div className="p-3">
            {selectedIdx !== null && selected ? (
              <SectionProperties
                section={selected}
                onChange={(updates) => updateSection(selectedIdx, updates)}
                modelFields={modelFields}
              />
            ) : (
              <TemplateProperties
                template={template}
                onChange={(updates) => updateTemplate(t => ({ ...t, ...updates }))}
              />
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

// ── Section Preview Components ──

function SectionPreview({ section }: { section: DocumentSection }) {
  switch (section.type) {
    case 'header':
      return (
        <div className="p-4 flex items-center gap-4" style={{ borderBottom: `3px solid ${section.accentColor || '#2563eb'}` }}>
          {section.showLogo && <div className="w-12 h-12 bg-muted rounded flex items-center justify-center text-xs text-muted-foreground">Logo</div>}
          {section.showCompanyDetails && (
            <div>
              <div className="font-bold text-sm">Company Name</div>
              <div className="text-xs text-muted-foreground">Address, Phone, Email</div>
            </div>
          )}
        </div>
      )
    case 'document_info':
      return (
        <div className="p-4">
          <div className="text-lg font-bold mb-2">{section.title || 'Document Title'}</div>
          <div className="grid grid-cols-2 gap-1">
            {(section.fields || []).map((f: any, i: number) => (
              <div key={i} className="flex gap-2 text-xs">
                <span className="font-medium text-muted-foreground">{f.label}:</span>
                <span className="text-blue-600 font-mono">{f.value}</span>
              </div>
            ))}
          </div>
        </div>
      )
    case 'parties':
      return (
        <div className="p-4 grid grid-cols-2 gap-4">
          {(section.columns || []).map((col: any, i: number) => (
            <div key={i}>
              <div className="text-xs font-bold mb-1">{col.title}</div>
              {(col.lines || []).map((line: string, j: number) => (
                <div key={j} className="text-xs text-blue-600 font-mono">{line}</div>
              ))}
            </div>
          ))}
        </div>
      )
    case 'table':
      return (
        <div className="p-2">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr style={{ backgroundColor: section.headerBgColor || '#f3f4f6' }}>
                {section.showRowNumbers && <th className="border px-2 py-1 text-left w-8">#</th>}
                {(section.columns || []).map((col: any, i: number) => (
                  <th key={i} className="border px-2 py-1" style={{ textAlign: col.align || 'left', width: col.width ? `${col.width}%` : undefined }}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3].map(row => (
                <tr key={row} className="text-muted-foreground">
                  {section.showRowNumbers && <td className="border px-2 py-1">{row}</td>}
                  {(section.columns || []).map((col: any, i: number) => (
                    <td key={i} className="border px-2 py-1 font-mono text-blue-600/60" style={{ textAlign: col.align || 'left' }}>
                      {`{${section.source}.${col.field}}`}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'totals':
      return (
        <div className="p-4 flex justify-end">
          <div className="w-1/2 space-y-1">
            {(section.rows || []).map((row: any, i: number) => (
              <div key={i} className={cn('flex justify-between text-xs', row.bold && 'font-bold border-t pt-1')}>
                <span>{row.label}</span>
                <span className="font-mono text-blue-600">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      )
    case 'text':
      return (
        <div className="p-4">
          <p className={cn('text-xs', section.bold && 'font-bold')} style={{ fontSize: section.fontSize, textAlign: section.align || 'left' }}>
            {section.content || 'Text content'}
          </p>
        </div>
      )
    case 'html':
      return (
        <div className="p-4">
          <div className="text-xs text-muted-foreground border border-dashed rounded p-2 font-mono">{section.content || '<p>HTML</p>'}</div>
        </div>
      )
    case 'spacer':
      return <div style={{ height: (section.height || 10) * 2 }} className="bg-muted/20 border-y border-dashed border-muted-foreground/10" />
    case 'page_break':
      return (
        <div className="flex items-center gap-2 py-2 px-4">
          <div className="flex-1 border-t-2 border-dashed border-muted-foreground/30" />
          <span className="text-[10px] uppercase text-muted-foreground tracking-wider">Page Break</span>
          <div className="flex-1 border-t-2 border-dashed border-muted-foreground/30" />
        </div>
      )
    case 'signature':
      return (
        <div className="p-4 grid gap-4" style={{ gridTemplateColumns: `repeat(${(section.columns || []).length}, 1fr)` }}>
          {(section.columns || []).map((col: any, i: number) => (
            <div key={i} className="text-center">
              {col.showLine && <div className="border-b border-muted-foreground/40 mb-1 h-10" />}
              <span className="text-xs text-muted-foreground">{col.label}</span>
            </div>
          ))}
        </div>
      )
    default:
      return <div className="p-4 text-xs text-muted-foreground">Unknown section: {section.type}</div>
  }
}

// ── Section Property Editors ──

function SectionProperties({ section, onChange, modelFields }: { section: DocumentSection; onChange: (u: Partial<DocumentSection>) => void; modelFields: { name: string; type: string; label?: string }[] }) {
  switch (section.type) {
    case 'header':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Show Logo</Label>
            <Switch checked={!!section.showLogo} onCheckedChange={(v) => onChange({ showLogo: v })} />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Show Company Details</Label>
            <Switch checked={!!section.showCompanyDetails} onCheckedChange={(v) => onChange({ showCompanyDetails: v })} />
          </div>
          <div>
            <Label className="text-xs">Accent Color</Label>
            <Input type="color" value={section.accentColor || '#2563eb'} onChange={(e) => onChange({ accentColor: e.target.value })} className="h-8 mt-1" />
          </div>
        </div>
      )

    case 'document_info':
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Title</Label>
            <Input value={section.title || ''} onChange={(e) => onChange({ title: e.target.value })} className="h-8 text-xs mt-1" />
          </div>
          <Separator />
          <Label className="text-xs">Info Fields</Label>
          <KeyValueListEditor
            items={section.fields || []}
            onChange={(fields) => onChange({ fields })}
            labelKey="label"
            valueKey="value"
            addLabel="Add Field"
            modelFields={modelFields}
          />
        </div>
      )

    case 'parties':
      return (
        <div className="space-y-3">
          <Label className="text-xs">Columns</Label>
          {(section.columns || []).map((col: any, i: number) => (
            <Card key={i} className="p-2 space-y-2">
              <div className="flex items-center gap-2">
                <Input value={col.title} onChange={(e) => {
                  const cols = [...(section.columns || [])]
                  cols[i] = { ...cols[i], title: e.target.value }
                  onChange({ columns: cols })
                }} className="h-7 text-xs flex-1" placeholder="Column title" />
                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => {
                  onChange({ columns: (section.columns || []).filter((_: any, j: number) => j !== i) })
                }}>
                  <Trash2Icon className="h-3 w-3" />
                </Button>
              </div>
              <Textarea
                value={(col.lines || []).join('\n')}
                onChange={(e) => {
                  const cols = [...(section.columns || [])]
                  cols[i] = { ...cols[i], lines: e.target.value.split('\n') }
                  onChange({ columns: cols })
                }}
                rows={3}
                className="text-xs font-mono"
                placeholder="One line per row. Use {record.field} for data binding"
              />
            </Card>
          ))}
          <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => {
            onChange({ columns: [...(section.columns || []), { title: 'Column', lines: ['{record.field}'] }] })
          }}>
            <PlusIcon className="h-3 w-3 mr-1" /> Add Column
          </Button>
        </div>
      )

    case 'table':
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Data Source (relation field)</Label>
            <Input value={section.source || ''} onChange={(e) => onChange({ source: e.target.value })} className="h-8 text-xs mt-1" placeholder="e.g. lines" />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Row Numbers</Label>
            <Switch checked={!!section.showRowNumbers} onCheckedChange={(v) => onChange({ showRowNumbers: v })} />
          </div>
          <div>
            <Label className="text-xs">Header Background</Label>
            <Input type="color" value={section.headerBgColor || '#f3f4f6'} onChange={(e) => onChange({ headerBgColor: e.target.value })} className="h-8 mt-1" />
          </div>
          <Separator />
          <Label className="text-xs">Columns</Label>
          {(section.columns || []).map((col: any, i: number) => (
            <Card key={i} className="p-2 space-y-1.5">
              <div className="flex items-center gap-1">
                <Input value={col.field} onChange={(e) => {
                  const cols = [...(section.columns || [])]
                  cols[i] = { ...cols[i], field: e.target.value }
                  onChange({ columns: cols })
                }} className="h-7 text-xs flex-1" placeholder="Field name" />
                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0" onClick={() => {
                  onChange({ columns: (section.columns || []).filter((_: any, j: number) => j !== i) })
                }}>
                  <Trash2Icon className="h-3 w-3" />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <Input value={col.label} onChange={(e) => {
                  const cols = [...(section.columns || [])]
                  cols[i] = { ...cols[i], label: e.target.value }
                  onChange({ columns: cols })
                }} className="h-7 text-xs" placeholder="Label" />
                <Select value={col.align || 'left'} onValueChange={(v) => {
                  const cols = [...(section.columns || [])]
                  cols[i] = { ...cols[i], align: v }
                  onChange({ columns: cols })
                }}>
                  <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={col.format || 'string'} onValueChange={(v) => {
                  const cols = [...(section.columns || [])]
                  cols[i] = { ...cols[i], format: v }
                  onChange({ columns: cols })
                }}>
                  <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="string">Text</SelectItem>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="currency">Currency</SelectItem>
                    <SelectItem value="percent">Percent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Input type="number" value={col.width || ''} onChange={(e) => {
                const cols = [...(section.columns || [])]
                cols[i] = { ...cols[i], width: parseInt(e.target.value) || undefined }
                onChange({ columns: cols })
              }} className="h-7 text-xs" placeholder="Width %" />
            </Card>
          ))}
          <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => {
            onChange({ columns: [...(section.columns || []), { field: '', label: 'Column', width: 25, align: 'left', format: 'string' }] })
          }}>
            <PlusIcon className="h-3 w-3 mr-1" /> Add Column
          </Button>
        </div>
      )

    case 'totals':
      return (
        <div className="space-y-3">
          <Label className="text-xs">Total Rows</Label>
          {(section.rows || []).map((row: any, i: number) => (
            <div key={i} className="flex items-center gap-1">
              <Input value={row.label} onChange={(e) => {
                const rows = [...(section.rows || [])]
                rows[i] = { ...rows[i], label: e.target.value }
                onChange({ rows })
              }} className="h-7 text-xs w-24" placeholder="Label" />
              <Input value={row.value} onChange={(e) => {
                const rows = [...(section.rows || [])]
                rows[i] = { ...rows[i], value: e.target.value }
                onChange({ rows })
              }} className="h-7 text-xs flex-1 font-mono" placeholder="{record.field}" />
              <Switch checked={!!row.bold} onCheckedChange={(v) => {
                const rows = [...(section.rows || [])]
                rows[i] = { ...rows[i], bold: v }
                onChange({ rows })
              }} />
              <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0" onClick={() => {
                onChange({ rows: (section.rows || []).filter((_: any, j: number) => j !== i) })
              }}>
                <Trash2Icon className="h-3 w-3" />
              </Button>
            </div>
          ))}
          <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => {
            onChange({ rows: [...(section.rows || []), { label: 'Amount', value: '{record.amount}', bold: false }] })
          }}>
            <PlusIcon className="h-3 w-3 mr-1" /> Add Row
          </Button>
        </div>
      )

    case 'text':
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Content</Label>
            <Textarea value={section.content || ''} onChange={(e) => onChange({ content: e.target.value })} rows={4} className="text-xs mt-1 font-mono" placeholder="Use {record.field} for data binding" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Font Size</Label>
              <Input type="number" value={section.fontSize || 10} onChange={(e) => onChange({ fontSize: parseInt(e.target.value) || 10 })} className="h-8 text-xs mt-1" />
            </div>
            <div>
              <Label className="text-xs">Align</Label>
              <Select value={section.align || 'left'} onValueChange={(v) => onChange({ align: v })}>
                <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Bold</Label>
            <Switch checked={!!section.bold} onCheckedChange={(v) => onChange({ bold: v })} />
          </div>
        </div>
      )

    case 'html':
      return (
        <div>
          <Label className="text-xs">HTML Content</Label>
          <Textarea value={section.content || ''} onChange={(e) => onChange({ content: e.target.value })} rows={8} className="text-xs mt-1 font-mono" />
        </div>
      )

    case 'spacer':
      return (
        <div>
          <Label className="text-xs">Height (mm)</Label>
          <Input type="number" value={section.height || 10} onChange={(e) => onChange({ height: parseInt(e.target.value) || 10 })} className="h-8 text-xs mt-1" />
        </div>
      )

    case 'page_break':
      return <p className="text-xs text-muted-foreground">No properties. Forces a new page at this point.</p>

    case 'signature':
      return (
        <div className="space-y-3">
          <Label className="text-xs">Signature Columns</Label>
          {(section.columns || []).map((col: any, i: number) => (
            <div key={i} className="flex items-center gap-1">
              <Input value={col.label} onChange={(e) => {
                const cols = [...(section.columns || [])]
                cols[i] = { ...cols[i], label: e.target.value }
                onChange({ columns: cols })
              }} className="h-7 text-xs flex-1" placeholder="Label" />
              <Switch checked={!!col.showLine} onCheckedChange={(v) => {
                const cols = [...(section.columns || [])]
                cols[i] = { ...cols[i], showLine: v }
                onChange({ columns: cols })
              }} />
              <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0" onClick={() => {
                onChange({ columns: (section.columns || []).filter((_: any, j: number) => j !== i) })
              }}>
                <Trash2Icon className="h-3 w-3" />
              </Button>
            </div>
          ))}
          <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => {
            onChange({ columns: [...(section.columns || []), { label: 'Signature', showLine: true }] })
          }}>
            <PlusIcon className="h-3 w-3 mr-1" /> Add Column
          </Button>
        </div>
      )

    default:
      return <p className="text-xs text-muted-foreground">No properties for this section type.</p>
  }
}

// ── Template-level Properties ──

function TemplateProperties({ template, onChange }: { template: DocumentTemplateDefinition; onChange: (u: Partial<DocumentTemplateDefinition>) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Select a section to edit its properties, or configure template-level settings below.</p>
      <Separator />
      <div>
        <Label className="text-xs">Paper Size</Label>
        <Select value={template.defaultPaperSize || 'A4'} onValueChange={(v) => onChange({ defaultPaperSize: v })}>
          <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="A4">A4</SelectItem>
            <SelectItem value="Letter">Letter</SelectItem>
            <SelectItem value="Legal">Legal</SelectItem>
            <SelectItem value="A3">A3</SelectItem>
            <SelectItem value="A5">A5</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Orientation</Label>
        <Select value={template.orientation || 'portrait'} onValueChange={(v: any) => onChange({ orientation: v })}>
          <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="portrait">Portrait</SelectItem>
            <SelectItem value="landscape">Landscape</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Currency Field</Label>
        <Input value={template.currency?.field || ''} onChange={(e) => onChange({ currency: e.target.value ? { field: e.target.value } : undefined })} className="h-8 text-xs mt-1" placeholder="e.g. currencyId" />
      </div>
      <Separator />
      <div>
        <Label className="text-xs">Context Mappings</Label>
        <p className="text-[11px] text-muted-foreground mb-2">Map data keys to record fields for auto-resolving relations.</p>
        <Textarea
          value={JSON.stringify(template.context || {}, null, 2)}
          onChange={(e) => {
            try { onChange({ context: JSON.parse(e.target.value) }) } catch {}
          }}
          rows={4}
          className="text-xs font-mono"
          placeholder='{"customer": "customerId", "lines": "lines"}'
        />
      </div>
    </div>
  )
}

// ── Reusable Key-Value List Editor ──

function KeyValueListEditor({ items, onChange, labelKey, valueKey, addLabel, modelFields }: {
  items: any[]
  onChange: (items: any[]) => void
  labelKey: string
  valueKey: string
  addLabel: string
  modelFields: { name: string; type: string; label?: string }[]
}) {
  return (
    <div className="space-y-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1">
          <Input
            value={item[labelKey] || ''}
            onChange={(e) => {
              const next = [...items]
              next[i] = { ...next[i], [labelKey]: e.target.value }
              onChange(next)
            }}
            className="h-7 text-xs w-24"
            placeholder="Label"
          />
          <Input
            value={item[valueKey] || ''}
            onChange={(e) => {
              const next = [...items]
              next[i] = { ...next[i], [valueKey]: e.target.value }
              onChange(next)
            }}
            className="h-7 text-xs flex-1 font-mono"
            placeholder="{record.field}"
          />
          <Button
            variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <Trash2Icon className="h-3 w-3" />
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => onChange([...items, { [labelKey]: '', [valueKey]: '' }])}>
        <PlusIcon className="h-3 w-3 mr-1" /> {addLabel}
      </Button>
    </div>
  )
}
