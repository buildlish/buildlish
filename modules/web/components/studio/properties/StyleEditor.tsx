import React from 'react'
import { Slider } from '@/components/ui/slider'
import { StyleSection, StyleBtn, SpacingControl, DimensionInput, ColorInput, SelectProp } from '../primitives'
import { AlignLeft, AlignCenter, AlignRight, Bold, Italic } from 'lucide-react'

interface StyleEditorProps {
  applyStyle: (property: string, value: string) => void
}

export function StyleEditor({ applyStyle }: StyleEditorProps) {
  return (
    <div className="space-y-4">
      <StyleSection title="Layout" defaultOpen>
        <Row label="Display">
          <SelectProp value="" options={['block', 'flex', 'grid', 'inline', 'inline-flex', 'none']} onChange={v => applyStyle('display', v)} placeholder="auto" />
        </Row>
        <Row label="Direction">
          <SelectProp value="" options={['row', 'column', 'row-reverse', 'column-reverse']} onChange={v => applyStyle('flexDirection', v)} placeholder="auto" />
        </Row>
        <Row label="Align">
          <div className="flex gap-0.5">
            <StyleBtn icon={AlignLeft} onClick={() => applyStyle('textAlign', 'left')} title="Left" />
            <StyleBtn icon={AlignCenter} onClick={() => applyStyle('textAlign', 'center')} title="Center" />
            <StyleBtn icon={AlignRight} onClick={() => applyStyle('textAlign', 'right')} title="Right" />
          </div>
        </Row>
        <Row label="Gap">
          <DimensionInput onChange={v => applyStyle('gap', v)} placeholder="0px" />
        </Row>
      </StyleSection>

      <StyleSection title="Size">
        <Row label="Width"><DimensionInput onChange={v => applyStyle('width', v)} placeholder="auto" /></Row>
        <Row label="Height"><DimensionInput onChange={v => applyStyle('height', v)} placeholder="auto" /></Row>
        <Row label="Min W"><DimensionInput onChange={v => applyStyle('minWidth', v)} placeholder="0" /></Row>
        <Row label="Max W"><DimensionInput onChange={v => applyStyle('maxWidth', v)} placeholder="none" /></Row>
      </StyleSection>

      <StyleSection title="Spacing">
        <SpacingControl label="Padding" onChange={v => applyStyle('padding', v)} />
        <SpacingControl label="Margin" onChange={v => applyStyle('margin', v)} />
      </StyleSection>

      <StyleSection title="Typography">
        <Row label="Size"><DimensionInput onChange={v => applyStyle('fontSize', v)} placeholder="inherit" /></Row>
        <Row label="Weight">
          <SelectProp value="" options={['100','200','300','400','500','600','700','800','900']} onChange={v => applyStyle('fontWeight', v)} placeholder="inherit" />
        </Row>
        <Row label="Height"><DimensionInput onChange={v => applyStyle('lineHeight', v)} placeholder="normal" /></Row>
        <Row label="Style">
          <div className="flex gap-0.5">
            <StyleBtn icon={Bold} onClick={() => applyStyle('fontWeight', 'bold')} title="Bold" />
            <StyleBtn icon={Italic} onClick={() => applyStyle('fontStyle', 'italic')} title="Italic" />
          </div>
        </Row>
      </StyleSection>

      <StyleSection title="Colors">
        <Row label="Text"><ColorInput onChange={v => applyStyle('color', v)} /></Row>
        <Row label="Background"><ColorInput onChange={v => applyStyle('backgroundColor', v)} /></Row>
        <Row label="Border"><ColorInput onChange={v => applyStyle('borderColor', v)} /></Row>
      </StyleSection>

      <StyleSection title="Border">
        <Row label="Width"><DimensionInput onChange={v => applyStyle('borderWidth', v)} placeholder="0" /></Row>
        <Row label="Style"><SelectProp value="" options={['none','solid','dashed','dotted','double']} onChange={v => applyStyle('borderStyle', v)} placeholder="none" /></Row>
        <Row label="Radius"><DimensionInput onChange={v => applyStyle('borderRadius', v)} placeholder="0" /></Row>
      </StyleSection>

      <StyleSection title="Effects">
        <Row label="Opacity">
          <Slider defaultValue={[100]} max={100} step={1} className="w-full" onValueChange={vals => applyStyle('opacity', String((vals[0] ?? 100) / 100))} />
        </Row>
        <Row label="Shadow">
          <SelectProp value="" options={[
            { value: 'none', label: 'None' },
            { value: '0 1px 2px rgba(0,0,0,.1)', label: 'Small' },
            { value: '0 4px 6px rgba(0,0,0,.1)', label: 'Medium' },
            { value: '0 10px 15px rgba(0,0,0,.1)', label: 'Large' },
            { value: '0 25px 50px rgba(0,0,0,.25)', label: 'XL' },
          ]} onChange={v => applyStyle('boxShadow', v)} placeholder="none" />
        </Row>
        <Row label="Overflow"><SelectProp value="" options={['visible','hidden','scroll','auto']} onChange={v => applyStyle('overflow', v)} placeholder="visible" /></Row>
      </StyleSection>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-muted-foreground w-16 shrink-0">{label}</span>
      <div className="flex-1">{children}</div>
    </div>
  )
}
