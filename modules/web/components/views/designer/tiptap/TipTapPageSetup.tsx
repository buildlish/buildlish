import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'

export interface PageSetup {
  paperSize: string
  orientation: 'portrait' | 'landscape'
  margins: { top: number; right: number; bottom: number; left: number }
}

export interface DocumentMeta {
  context: Record<string, string>
  currency?: { field: string }
  watermark?: { field: string; values: string[] }
  defaultFont: string
  defaultFontSize: number
}

interface TipTapPageSetupProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  pageSetup: PageSetup
  meta: DocumentMeta
  onSave: (pageSetup: PageSetup, meta: DocumentMeta) => void
}

export function TipTapPageSetup({ open, onOpenChange, pageSetup, meta, onSave }: TipTapPageSetupProps) {
  // Use controlled local state to avoid updating parent on every keystroke
  const ps = { ...pageSetup }
  const m = { ...meta }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)

    const updatedPs: PageSetup = {
      paperSize: fd.get('paperSize') as string || ps.paperSize,
      orientation: (fd.get('orientation') as string || ps.orientation) as 'portrait' | 'landscape',
      margins: {
        top: Number(fd.get('marginTop')) || ps.margins.top,
        right: Number(fd.get('marginRight')) || ps.margins.right,
        bottom: Number(fd.get('marginBottom')) || ps.margins.bottom,
        left: Number(fd.get('marginLeft')) || ps.margins.left,
      },
    }

    const updatedMeta: DocumentMeta = {
      context: m.context, // Keep existing context
      currency: (fd.get('currencyField') as string) ? { field: fd.get('currencyField') as string } : undefined,
      watermark: (fd.get('watermarkField') as string)
        ? {
            field: fd.get('watermarkField') as string,
            values: (fd.get('watermarkValues') as string || '').split(',').map(s => s.trim()).filter(Boolean),
          }
        : undefined,
      defaultFont: fd.get('defaultFont') as string || m.defaultFont,
      defaultFontSize: Number(fd.get('defaultFontSize')) || m.defaultFontSize,
    }

    onSave(updatedPs, updatedMeta)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Page Setup</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Paper */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Paper Size</Label>
              <Select name="paperSize" defaultValue={ps.paperSize}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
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
              <Select name="orientation" defaultValue={ps.orientation}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="portrait">Portrait</SelectItem>
                  <SelectItem value="landscape">Landscape</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Margins */}
          <div>
            <Label className="text-xs">Margins (mm)</Label>
            <div className="grid grid-cols-4 gap-2 mt-1">
              <div>
                <Label className="text-[10px] text-muted-foreground">Top</Label>
                <Input name="marginTop" type="number" defaultValue={ps.margins.top} className="h-7 text-xs" />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Right</Label>
                <Input name="marginRight" type="number" defaultValue={ps.margins.right} className="h-7 text-xs" />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Bottom</Label>
                <Input name="marginBottom" type="number" defaultValue={ps.margins.bottom} className="h-7 text-xs" />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Left</Label>
                <Input name="marginLeft" type="number" defaultValue={ps.margins.left} className="h-7 text-xs" />
              </div>
            </div>
          </div>

          <Separator />

          {/* Typography */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Default Font</Label>
              <Select name="defaultFont" defaultValue={m.defaultFont}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Helvetica">Helvetica</SelectItem>
                  <SelectItem value="Times">Times</SelectItem>
                  <SelectItem value="Courier">Courier</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Default Font Size</Label>
              <Input name="defaultFontSize" type="number" defaultValue={m.defaultFontSize} className="h-8 text-xs mt-1" />
            </div>
          </div>

          <Separator />

          {/* Currency */}
          <div>
            <Label className="text-xs">Currency Field</Label>
            <Input
              name="currencyField"
              defaultValue={m.currency?.field || ''}
              placeholder="e.g., currencyId"
              className="h-8 text-xs mt-1"
            />
          </div>

          {/* Watermark */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Watermark Field</Label>
              <Input
                name="watermarkField"
                defaultValue={m.watermark?.field || ''}
                placeholder="e.g., status"
                className="h-8 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Watermark Values</Label>
              <Input
                name="watermarkValues"
                defaultValue={m.watermark?.values?.join(', ') || ''}
                placeholder="draft, cancelled"
                className="h-8 text-xs mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
