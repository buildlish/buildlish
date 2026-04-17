import { useState, useMemo } from 'react'
import type { Editor } from '@tiptap/react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { SearchIcon, DatabaseIcon, FileTextIcon, BuildingIcon, HashIcon } from 'lucide-react'

interface TipTapFieldSidebarProps {
  editor: Editor | null
  modelFields: { name: string; type: string; label?: string }[]
  onInsertDataTable: () => void
}

const COMPANY_FIELDS = [
  { name: 'company.name', label: 'Company Name' },
  { name: 'company.email', label: 'Company Email' },
  { name: 'company.phone', label: 'Company Phone' },
  { name: 'company.address', label: 'Company Address' },
  { name: 'company.website', label: 'Company Website' },
  { name: 'company.taxId', label: 'Company Tax ID' },
]

const SPECIAL_FIELDS = [
  { name: 'page.number', label: 'Page Number' },
  { name: 'page.count', label: 'Total Pages' },
  { name: 'date.today', label: "Today's Date" },
]

export function TipTapFieldSidebar({ editor, modelFields, onInsertDataTable }: TipTapFieldSidebarProps) {
  const [search, setSearch] = useState('')

  const filteredModelFields = useMemo(() => {
    if (!search) return modelFields
    const q = search.toLowerCase()
    return modelFields.filter(
      f => f.name.toLowerCase().includes(q) || (f.label || '').toLowerCase().includes(q)
    )
  }, [modelFields, search])

  const filteredCompanyFields = useMemo(() => {
    if (!search) return COMPANY_FIELDS
    const q = search.toLowerCase()
    return COMPANY_FIELDS.filter(f => f.name.includes(q) || f.label.toLowerCase().includes(q))
  }, [search])

  const filteredSpecialFields = useMemo(() => {
    if (!search) return SPECIAL_FIELDS
    const q = search.toLowerCase()
    return SPECIAL_FIELDS.filter(f => f.name.includes(q) || f.label.toLowerCase().includes(q))
  }, [search])

  function insertField(field: string, label: string) {
    if (!editor) return
    editor.chain().focus().insertContent({
      type: 'mergeField',
      attrs: { field: `record.${field}`, label },
    }).run()
  }

  function insertCompanyField(field: string, label: string) {
    if (!editor) return
    editor.chain().focus().insertContent({
      type: 'mergeField',
      attrs: { field, label },
    }).run()
  }

  function FieldButton({ name, label, onClick }: { name: string; label: string; onClick: () => void }) {
    return (
      <button
        className="w-full text-left px-2 py-1 rounded text-xs hover:bg-muted transition-colors truncate"
        onClick={onClick}
        title={`Insert {{${name}}}`}
      >
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground ml-1">({name})</span>
      </button>
    )
  }

  return (
    <div className="w-64 border-l bg-background flex flex-col shrink-0">
      {/* Search */}
      <div className="p-2 border-b">
        <div className="relative">
          <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search fields..."
            className="h-7 text-xs pl-7"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-3">
          {/* Record fields */}
          {filteredModelFields.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground flex items-center gap-1 px-2 mb-1">
                <DatabaseIcon className="h-3 w-3" />
                Record Fields
              </Label>
              <div className="space-y-0.5">
                {filteredModelFields.map(f => (
                  <FieldButton
                    key={f.name}
                    name={f.name}
                    label={f.label || f.name}
                    onClick={() => insertField(f.name, f.label || f.name)}
                  />
                ))}
              </div>
            </div>
          )}

          <Separator />

          {/* Company fields */}
          {filteredCompanyFields.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground flex items-center gap-1 px-2 mb-1">
                <BuildingIcon className="h-3 w-3" />
                Company
              </Label>
              <div className="space-y-0.5">
                {filteredCompanyFields.map(f => (
                  <FieldButton
                    key={f.name}
                    name={f.name}
                    label={f.label}
                    onClick={() => insertCompanyField(f.name, f.label)}
                  />
                ))}
              </div>
            </div>
          )}

          <Separator />

          {/* Special fields */}
          {filteredSpecialFields.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground flex items-center gap-1 px-2 mb-1">
                <HashIcon className="h-3 w-3" />
                Special
              </Label>
              <div className="space-y-0.5">
                {filteredSpecialFields.map(f => (
                  <FieldButton
                    key={f.name}
                    name={f.name}
                    label={f.label}
                    onClick={() => insertCompanyField(f.name, f.label)}
                  />
                ))}
              </div>
            </div>
          )}

          <Separator />

          {/* Insert Data Table */}
          <div>
            <Label className="text-xs text-muted-foreground flex items-center gap-1 px-2 mb-1">
              <FileTextIcon className="h-3 w-3" />
              Data Tables
            </Label>
            <Button
              variant="outline"
              size="sm"
              className="w-full h-7 text-xs"
              onClick={onInsertDataTable}
            >
              Insert Data Table
            </Button>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
