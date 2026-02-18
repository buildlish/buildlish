import React, { useState, useEffect } from 'react'
import { Label } from '@/components/ui/label'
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
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'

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
  token
}) => {
  const [options, setOptions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    fetchOptions()
  }, [relation])

  const fetchOptions = async () => {
    if (!relation) return
    try {
      setLoading(true)
      const endpoint = modelToEndpoint(relation)
      const response = await fetch(
        `http://localhost:3000/api/data/${endpoint}?limit=100`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      )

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

  const getDisplayName = (option: any) =>
    option.displayName || option.name || option.title || option.id

  const selectedOption = options.find(o => o.id === value)

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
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
              <CommandEmpty>No results found.</CommandEmpty>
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
                        value === option.id ? 'opacity-100' : 'opacity-0'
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
    </div>
  )
}
