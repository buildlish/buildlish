import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Maximize2, Minimize2 } from 'lucide-react'
import { DimensionInput } from './DimensionInput'

interface SpacingControlProps {
  label: string
  onChange: (value: string) => void
}

export function SpacingControl({ label, onChange }: SpacingControlProps) {
  const [uniform, setUniform] = useState(true)
  const [sides, setSides] = useState({ top: '', right: '', bottom: '', left: '' })

  const updateSide = (side: keyof typeof sides, value: string) => {
    const next = { ...sides, [side]: value }
    setSides(next)
    onChange(`${next.top || '0'} ${next.right || '0'} ${next.bottom || '0'} ${next.left || '0'}`)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] text-muted-foreground">{label}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setUniform(!uniform)}>
              {uniform ? <Maximize2 className="h-2.5 w-2.5" /> : <Minimize2 className="h-2.5 w-2.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="text-[10px]">{uniform ? 'Individual sides' : 'Uniform'}</TooltipContent>
        </Tooltip>
      </div>
      {uniform ? (
        <DimensionInput onChange={onChange} placeholder="0px" />
      ) : (
        <div className="grid grid-cols-2 gap-1">
          <DimensionInput onChange={v => updateSide('top', v)} placeholder="top" />
          <DimensionInput onChange={v => updateSide('right', v)} placeholder="right" />
          <DimensionInput onChange={v => updateSide('bottom', v)} placeholder="bottom" />
          <DimensionInput onChange={v => updateSide('left', v)} placeholder="left" />
        </div>
      )}
    </div>
  )
}
