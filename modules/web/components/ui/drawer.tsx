import * as React from "react"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/**
 * Drawer — semantic alias for Sheet with the side-panel default that
 * most callers want. Aliasing keeps `Sheet` available for the cases
 * that genuinely need top/bottom/start sides while letting most
 * consumers write `<Drawer>` without remembering to pass `side="end"`.
 *
 * Drawer.Content defaults to `side="right"`. The underlying Sheet's
 * `right` variant already includes RTL-flipped slide animations
 * (`rtl:slide-in-from-left`), so the panel comes in from the inline
 * edge regardless of direction. Callers can still override per use.
 */
export const Drawer = Sheet
export const DrawerTrigger = SheetTrigger
export const DrawerPortal = SheetPortal
export const DrawerOverlay = SheetOverlay
export const DrawerClose = SheetClose
export const DrawerHeader = SheetHeader
export const DrawerFooter = SheetFooter
export const DrawerTitle = SheetTitle
export const DrawerDescription = SheetDescription

export const DrawerContent = React.forwardRef<
  React.ElementRef<typeof SheetContent>,
  React.ComponentPropsWithoutRef<typeof SheetContent>
>(({ side = "right", className, ...props }, ref) => (
  <SheetContent
    ref={ref}
    side={side}
    className={cn("flex flex-col", className)}
    {...props}
  />
))
DrawerContent.displayName = "DrawerContent"

export default Drawer
