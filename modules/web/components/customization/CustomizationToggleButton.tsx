/**
 * CustomizationToggleButton — small button that opens the CustomizationPanel.
 * Drop into any toolbar (user menu, admin bar, settings page).
 */
import { Button } from '@/components/ui/button'
import { Sparkles } from 'lucide-react'
import { useCustomizationStore } from '@/stores/customization'

interface Props {
  variant?: 'default' | 'ghost' | 'outline' | 'secondary'
  size?: 'default' | 'sm' | 'icon'
  showLabel?: boolean
  className?: string
}

export function CustomizationToggleButton({
  variant = 'ghost',
  size = 'sm',
  showLabel = true,
  className,
}: Props) {
  const togglePanel = useCustomizationStore((s) => s.togglePanel)
  const manifestCount = useCustomizationStore((s) => s.manifests.length)

  return (
    <Button
      variant={variant}
      size={size}
      onClick={togglePanel}
      className={className}
      title={`Customize UI${manifestCount > 0 ? ` (${manifestCount} active)` : ''}`}
    >
      <Sparkles className="h-3.5 w-3.5" />
      {showLabel && <span className="ms-1.5 text-xs">Customize</span>}
      {manifestCount > 0 && (
        <span className="ms-1.5 text-[10px] rounded-full bg-primary/15 text-primary px-1.5 py-0.5">
          {manifestCount}
        </span>
      )}
    </Button>
  )
}
