import React, { useState, useEffect } from 'react'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { cn, modelToEndpoint } from '@/lib/utils'
import { Check, ChevronsUpDown, ExternalLink, Loader2, Plus } from 'lucide-react'
import { DomainEngine, type Domain } from '@/lib/domain'
import { useNavigationStore } from '@/stores/navigation'
import { QuickEntryDialog } from '../shared/QuickEntryDialog'

interface Many2OneFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  relation: string
  readonly?: boolean
  placeholder?: string
  token: string
  domain?: Domain
  /** Render as a clickable internal link in readonly mode (default: false) */
  link?: boolean
  help?: string
}

export const Many2OneField: React.FC<Many2OneFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  relation,
  readonly = false,
  placeholder = 'Select...',
  token,
  domain,
  link = false,
  help,
}) => {
  // Normalize value: accept both plain UUID strings and { id, name } objects
  const resolvedValue = value && typeof value === 'object' ? (value as any).id : value

  const navigateToRelatedRecord = useNavigationStore((s) => s.navigateToRelatedRecord)

  const [options, setOptions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [quickEntryOpen, setQuickEntryOpen] = useState(false)

  useEffect(() => {
    if (!readonly) fetchOptions()
  }, [relation, readonly])

  if (readonly) {
    // Extract display name from { id, name/displayName/firstName } object
    const obj = value && typeof value === 'object' ? value as any : null
    const displayName = obj
      ? (obj.displayName || obj.name || (obj.firstName ? [obj.firstName, obj.lastName].filter(Boolean).join(' ') : null) || obj.title || obj.code || obj.email)
      : null
    const displayText = displayName || resolvedValue

    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {resolvedValue && displayText
            ? link
              ? <button
                  type="button"
                  className="text-primary hover:underline flex items-center gap-1 cursor-pointer"
                  onClick={() => navigateToRelatedRecord(relation, resolvedValue)}
                >
                  {displayText}
                  <ExternalLink className="h-3 w-3" />
                </button>
              : <span>{displayText}</span>
            : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  const fetchOptions = async () => {
    if (!relation) return
    try {
      setLoading(true)
      // For language fields, use company-filtered endpoint
      const isLanguageField = relation === 'languages' && (name === 'languageId' || name === 'defaultLanguageId')

      let url: string
      if (isLanguageField) {
        url = '/api/company-languages'
      } else {
        const params = new URLSearchParams({ limit: '100' })
        if (domain && !DomainEngine.isEmpty(domain)) {
          params.set('domain', DomainEngine.toQueryParam(domain))
        }
        url = `/api/data/${modelToEndpoint(relation)}?${params}`
      }

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      })

      if (response.ok) {
        const result = await response.json()
        setOptions(result.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch options:', error)
    } finally {
      setLoading(false)
    }
  }

  const getDisplayName = (option: any) => {
    if (option.displayName) return option.displayName
    if (option.name) return option.name
    if (option.firstName || option.lastName) {
      return [option.firstName, option.lastName].filter(Boolean).join(' ')
    }
    return option.title || option.code || option.email || option.username || option.id
  }

  const selectedOption = options.find(o => o.id === resolvedValue)

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={name}
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between font-normal"
            disabled={readonly || loading}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin me-2" />
                Loading...
              </>
            ) : selectedOption ? (
              getDisplayName(selectedOption)
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )}
            <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 z-[60]" align="start">
          <Command>
            <CommandInput placeholder={`Search ${label.toLowerCase()}...`} />
            <CommandList>
              <CommandEmpty>
                <div className="py-2 text-center">
                  <p className="text-sm text-muted-foreground mb-2">No results found.</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs gap-1"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setOpen(false)
                      setQuickEntryOpen(true)
                    }}
                  >
                    <Plus className="h-3 w-3" />
                    Create new
                  </Button>
                </div>
              </CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.id}
                    value={getDisplayName(option)}
                    onSelect={() => {
                      onChange?.(option.id)
                      setOpen(false)
                    }}
                  >
                    <Check
                      className={cn(
                        'me-2 h-4 w-4',
                        resolvedValue === option.id ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    {getDisplayName(option)}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <QuickEntryDialog
        open={quickEntryOpen}
        onOpenChange={setQuickEntryOpen}
        relation={relation}
        token={token}
        onCreated={(record) => {
          onChange?.(record.id)
          // Add to options so it shows immediately
          setOptions(prev => [{ id: record.id, name: record.name }, ...prev])
        }}
      />
    </div>
  )
}
