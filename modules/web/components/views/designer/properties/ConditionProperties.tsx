import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { XIcon } from 'lucide-react'
import type { VisualElement, DisplayRule } from '../hooks/useDesignerStore'

interface ConditionPropertiesProps {
  element: VisualElement
  onChange: (updates: Partial<VisualElement>) => void
}

export function ConditionProperties({ element, onChange }: ConditionPropertiesProps) {
  const rule = element.displayRule as DisplayRule | undefined

  const setRule = (updates: Partial<DisplayRule>) => {
    onChange({
      displayRule: {
        field: rule?.field || '',
        operator: rule?.operator || 'equals',
        ...rule,
        ...updates,
      },
    })
  }

  const clearRule = () => {
    onChange({ displayRule: undefined })
  }

  const needsValue = rule?.operator && !['is_empty', 'is_not_empty'].includes(rule.operator)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Display Condition</h4>
        {rule && (
          <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={clearRule}>
            <XIcon className="w-3 h-3" />
          </Button>
        )}
      </div>

      {!rule ? (
        <Button
          variant="outline"
          size="sm"
          className="w-full text-xs"
          onClick={() => setRule({ field: '', operator: 'equals' })}
        >
          Add display condition
        </Button>
      ) : (
        <>
          <div>
            <Label className="text-xs">Field</Label>
            <Input
              className="h-7 text-xs"
              value={rule.field || ''}
              onChange={(e) => setRule({ field: e.target.value })}
              placeholder="record.status"
            />
          </div>
          <div>
            <Label className="text-xs">Operator</Label>
            <Select
              value={rule.operator || 'equals'}
              onValueChange={(v: DisplayRule['operator']) => setRule({ operator: v })}
            >
              <SelectTrigger className="h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="equals">Equals</SelectItem>
                <SelectItem value="not_equals">Not Equals</SelectItem>
                <SelectItem value="in">In</SelectItem>
                <SelectItem value="not_in">Not In</SelectItem>
                <SelectItem value="is_empty">Is Empty</SelectItem>
                <SelectItem value="is_not_empty">Is Not Empty</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {needsValue && (
            <div>
              <Label className="text-xs">Value</Label>
              <Input
                className="h-7 text-xs"
                value={typeof rule.value === 'string' ? rule.value : JSON.stringify(rule.value ?? '')}
                onChange={(e) => {
                  const v = e.target.value
                  // Try to parse as JSON for arrays
                  try {
                    const parsed = JSON.parse(v)
                    setRule({ value: parsed })
                  } catch {
                    setRule({ value: v })
                  }
                }}
                placeholder={rule.operator === 'in' || rule.operator === 'not_in' ? '["a","b"]' : 'value'}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
