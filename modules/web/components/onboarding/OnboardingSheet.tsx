import React from 'react'
import { Sparkles } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { OnboardingChat } from './OnboardingChat'

interface OnboardingSheetProps {
  /**
   * Render mode:
   *   - `fab` (default) — floating action button at bottom-right
   *   - `banner`        — full-width banner card meant for the launcher hero
   *   - `inline`        — render the trigger as a regular Button
   *   - `controlled`    — render no trigger; parent controls `open`
   */
  variant?: 'fab' | 'banner' | 'inline' | 'controlled'
  label?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/**
 * OnboardingSheet — opens OnboardingChat in a right-side sheet.
 *
 * Mounted on the launcher so first-time users see a clear path to the
 * consultant. Existing tenants can re-open it whenever they want to add
 * a new business unit / re-evaluate their stack.
 *
 * Dismissal is intentionally not persisted — the sheet should always be
 * accessible. If you want the FAB to fade after first use, wrap the
 * trigger in a parent that reads from localStorage.
 */
export const OnboardingSheet: React.FC<OnboardingSheetProps> = ({
  variant = 'fab',
  label = 'Setup with AI',
  open,
  onOpenChange,
}) => {
  const trigger = (() => {
    switch (variant) {
      case 'banner':
        return (
          <SheetTrigger asChild>
            <button className="group w-full text-start rounded-xl border bg-gradient-to-br from-primary/10 via-background to-background hover:from-primary/20 transition-colors p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-base font-semibold">
                    New here? Chat with our consultant.
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Tell us about your business and we'll set up a tailored workspace in minutes — modules, workflows, localization, sample data.
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-2 text-sm text-primary font-medium">
                  Start
                  <span aria-hidden>→</span>
                </div>
              </div>
            </button>
          </SheetTrigger>
        )
      case 'inline':
        return (
          <SheetTrigger asChild>
            <Button variant="default" size="sm" className="gap-2">
              <Sparkles className="h-4 w-4" />
              {label}
            </Button>
          </SheetTrigger>
        )
      case 'controlled':
        return null
      case 'fab':
      default:
        return (
          <SheetTrigger asChild>
            <button
              aria-label={label}
              className="fixed bottom-6 end-6 z-50 inline-flex h-12 items-center gap-2 rounded-full bg-primary text-primary-foreground shadow-xl hover:opacity-90 transition-opacity px-5"
            >
              <Sparkles className="h-5 w-5" />
              <span className="text-sm font-medium">{label}</span>
            </button>
          </SheetTrigger>
        )
    }
  })()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger}
      <SheetContent
        side="right"
        className="p-0 w-full sm:w-[480px] sm:max-w-[480px] flex flex-col"
      >
        <SheetHeader className="px-6 py-4 border-b">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Setup Consultant
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 min-h-0 overflow-hidden">
          <OnboardingChat
            onComplete={() => onOpenChange?.(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
