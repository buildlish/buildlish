import React, { useRef } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Upload, X, FileIcon } from 'lucide-react'

interface FileFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  accept?: string
}

export const FileField: React.FC<FileFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  accept
}) => {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      onChange?.(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  const fileName = value
    ? (value.startsWith('data:') ? 'Uploaded file' : value.split('/').pop() || 'File')
    : null

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
      <Input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        disabled={readonly}
        className="hidden"
      />
      {fileName ? (
        <div className="flex items-center gap-2 rounded-md border p-2">
          <FileIcon className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="text-sm truncate flex-1">{fileName}</span>
          {!readonly && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              onClick={() => {
                onChange?.('')
                if (inputRef.current) inputRef.current.value = ''
              }}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={readonly}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          Choose File
        </Button>
      )}
    </div>
  )
}
