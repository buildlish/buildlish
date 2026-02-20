import * as React from "react"
import { Upload, File, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Progress } from "@/components/ui/progress"

export interface FileItem {
  file: File
  progress?: number
  error?: string
}

export interface FileUploaderProps {
  accept?: string
  maxSize?: number // bytes
  maxFiles?: number
  multiple?: boolean
  disabled?: boolean
  className?: string
  files?: FileItem[]
  onFilesChange?: (files: FileItem[]) => void
  onUpload?: (files: File[]) => void
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FileUploader({
  accept,
  maxSize,
  maxFiles = 10,
  multiple = true,
  disabled = false,
  className,
  files = [],
  onFilesChange,
  onUpload,
}: FileUploaderProps) {
  const [isDragOver, setIsDragOver] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleFiles = React.useCallback(
    (newFiles: FileList | null) => {
      if (!newFiles || disabled) return
      const arr = Array.from(newFiles)
      const valid = arr
        .filter((f) => !maxSize || f.size <= maxSize)
        .slice(0, maxFiles - files.length)
      const items: FileItem[] = valid.map((f) => ({ file: f }))
      const updated = [...files, ...items]
      onFilesChange?.(updated)
      onUpload?.(valid)
    },
    [disabled, maxSize, maxFiles, files, onFilesChange, onUpload]
  )

  const handleDrop = React.useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragOver(false)
      handleFiles(e.dataTransfer.files)
    },
    [handleFiles]
  )

  const handleRemove = (index: number) => {
    const updated = files.filter((_, i) => i !== index)
    onFilesChange?.(updated)
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setIsDragOver(true)
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-all duration-200 ease-smooth cursor-pointer",
          isDragOver
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-muted-foreground/50",
          disabled && "pointer-events-none opacity-50"
        )}
      >
        <Upload className="h-8 w-8 text-muted-foreground" />
        <div className="space-y-1">
          <p className="text-sm font-medium">
            Drop files here or click to browse
          </p>
          <p className="text-xs text-muted-foreground">
            {accept && `Accepted: ${accept}`}
            {maxSize && `${accept ? " · " : ""}Max: ${formatSize(maxSize)}`}
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ""
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((item, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm"
            >
              <File className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <p className="truncate font-medium">{item.file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(item.file.size)}
                  {item.error && (
                    <span className="ms-2 text-destructive">{item.error}</span>
                  )}
                </p>
                {item.progress != null && item.progress < 100 && (
                  <Progress value={item.progress} className="mt-1 h-1" />
                )}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(i)}
                className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
FileUploader.displayName = "FileUploader"

export { FileUploader }
