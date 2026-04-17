import React, { useState, useRef } from 'react'
import { FieldLabel } from './FieldLabel'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { X, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TagFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string[]
  onChange?: (value: string[]) => void
  readonly?: boolean
  help?: string
  /** Predefined tag options for autocomplete */
  options?: string[]
  /** Max number of tags */
  max?: number
  /** Color palette for tags */
  colorful?: boolean
}

const TAG_COLORS = [
  'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800',
  'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
  'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800',
  'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800',
  'bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/30 dark:text-pink-400 dark:border-pink-800',
  'bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800',
  'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800',
  'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800',
]

export const TagField: React.FC<TagFieldProps> = ({
  name,
  label,
  required = false,
  value = [],
  onChange,
  readonly = false,
  help,
  options = [],
  max,
  colorful = true,
}) => {
  const [inputValue, setInputValue] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const tags = Array.isArray(value) ? value : []

  const addTag = (tag: string) => {
    const trimmed = tag.trim()
    if (!trimmed) return
    if (tags.includes(trimmed)) return
    if (max && tags.length >= max) return
    onChange?.([...tags, trimmed])
    setInputValue('')
    setShowSuggestions(false)
  }

  const removeTag = (tag: string) => {
    onChange?.(tags.filter(t => t !== tag))
  }

  const filteredSuggestions = options.filter(
    opt => !tags.includes(opt) && opt.toLowerCase().includes(inputValue.toLowerCase())
  )

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="flex flex-wrap gap-1 py-1.5 min-h-[2.25rem]">
          {tags.length > 0 ? tags.map((tag, i) => (
            <span
              key={tag}
              className={cn(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium',
                colorful ? TAG_COLORS[i % TAG_COLORS.length] : 'bg-secondary text-secondary-foreground'
              )}
            >
              {tag}
            </span>
          )) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div
        className="flex flex-wrap items-center gap-1.5 rounded-md border bg-card px-2 py-1.5 min-h-[2.25rem] focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {tags.map((tag, i) => (
          <span
            key={tag}
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors',
              colorful ? TAG_COLORS[i % TAG_COLORS.length] : 'bg-secondary text-secondary-foreground'
            )}
          >
            {tag}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeTag(tag) }}
              className="hover:opacity-70 -mr-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {(!max || tags.length < max) && (
          <div className="relative flex-1 min-w-[80px]">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                setShowSuggestions(true)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addTag(inputValue)
                }
                if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
                  removeTag(tags[tags.length - 1])
                }
                if (e.key === 'Escape') {
                  setShowSuggestions(false)
                }
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              placeholder={tags.length === 0 ? 'Add tags...' : ''}
              className="border-0 shadow-none h-6 px-0 focus-visible:ring-0 text-xs"
            />
            {/* Suggestions dropdown */}
            {showSuggestions && filteredSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 z-50 rounded-md border bg-popover shadow-md overflow-hidden">
                {filteredSuggestions.slice(0, 6).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="w-full text-start px-2 py-1.5 text-xs hover:bg-muted transition-colors"
                    onMouseDown={(e) => { e.preventDefault(); addTag(suggestion) }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {max && (
        <p className="text-[10px] text-muted-foreground">
          {tags.length}/{max} tags
        </p>
      )}
    </div>
  )
}
