import React, { useCallback } from 'react'
import { Label } from '@/components/ui/label'
import { FileUploader, type FileItem } from '@/components/ui/file-uploader'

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
  // Convert current value to FileItem[] for display
  const files: FileItem[] = value
    ? [{
        file: new File([], value.startsWith('data:') ? 'Uploaded file' : (value.split('/').pop() || 'File')),
        progress: 100
      }]
    : []

  const handleFilesChange = useCallback((items: FileItem[]) => {
    if (items.length === 0) {
      onChange?.('')
      return
    }
    // Read as data URL for the last added file
    const lastItem = items[items.length - 1]
    if (lastItem && lastItem.file.size > 0) {
      const reader = new FileReader()
      reader.onload = () => {
        onChange?.(reader.result as string)
      }
      reader.readAsDataURL(lastItem.file)
    } else {
      onChange?.('')
    }
  }, [onChange])

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
      <FileUploader
        accept={accept}
        multiple={false}
        maxFiles={1}
        disabled={readonly}
        files={files}
        onFilesChange={handleFilesChange}
      />
    </div>
  )
}
