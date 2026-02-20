import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'

interface Language {
  id: string
  code: string
  name: string
  nativeName?: string
  direction?: string
  isActive?: boolean
}

interface TranslationEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  fieldName: string
  fieldLabel: string
  translations: Record<string, string>
  onSave: (translations: Record<string, string>) => void
  multiline?: boolean
  token: string
}

export const TranslationEditor: React.FC<TranslationEditorProps> = ({
  open,
  onOpenChange,
  fieldLabel,
  translations,
  onSave,
  multiline = false,
  token,
}) => {
  const [languages, setLanguages] = useState<Language[]>([])
  const [values, setValues] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  // Fetch active languages
  useEffect(() => {
    if (!open) return
    setLoading(true)
    fetch('/api/data/languages?limit=100&filter=' + encodeURIComponent(JSON.stringify({ isActive: true })), {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(result => {
        if (result.success && result.data) {
          setLanguages(result.data)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [open, token])

  // Sync translations into local state when dialog opens
  useEffect(() => {
    if (open) {
      setValues({ ...translations })
    }
  }, [open, translations])

  const handleChange = (langCode: string, value: string) => {
    setValues(prev => ({ ...prev, [langCode]: value }))
  }

  const handleSave = () => {
    // Remove empty values
    const cleaned: Record<string, string> = {}
    for (const [key, val] of Object.entries(values)) {
      if (val && val.trim()) cleaned[key] = val
    }
    onSave(cleaned)
    onOpenChange(false)
  }

  // Normalize language code from en-US to en_US for matching
  const normalizeCode = (code: string) => code.replace('-', '_')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Translate: {fieldLabel}</DialogTitle>
          <DialogDescription>
            Enter translations for each language. Empty translations will use the default (en_US) value.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-4 pe-4">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading languages...</p>
            ) : languages.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active languages found.</p>
            ) : (
              languages.map((lang) => {
                const code = normalizeCode(lang.code)
                const isRTL = lang.direction === 'rtl'
                const InputComponent = multiline ? Textarea : Input

                return (
                  <div key={lang.id} className="space-y-1">
                    <Label className="flex items-center gap-2">
                      <span>{lang.nativeName || lang.name}</span>
                      <span className="text-muted-foreground text-xs">({lang.code})</span>
                      {isRTL && <Badge variant="outline" className="text-[10px] px-1 py-0">RTL</Badge>}
                    </Label>
                    <InputComponent
                      value={values[code] || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => handleChange(code, e.target.value)}
                      dir={isRTL ? 'rtl' : 'ltr'}
                      placeholder={`${fieldLabel} in ${lang.name}`}
                      {...(multiline ? { rows: 3 } : {})}
                    />
                  </div>
                )
              })
            )}
          </div>
        </ScrollArea>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave}>Save Translations</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
