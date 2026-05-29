/**
 * FloatingIcons — decorative drift field for the hero background.
 *
 * Renders ~12 category icons scattered around the hero, each in a
 * pastel-tinted rounded tile, gently bobbing on its own orbit. They
 * stand in for the kinds of software people replace with Buildlish
 * (CRM, accounting, kanban, support, calendars, etc.) — a visual
 * shorthand for "all of this, one platform."
 *
 * Pure server component — no state, no event handlers. Sits behind
 * the prompt input (lower z-index) and never blocks pointer events.
 */
import {
  Users, DollarSign, ShoppingCart, BarChart3, Calendar, Mail,
  MessageSquare, FileText, Kanban, Briefcase, Database, Box,
  Receipt, Headphones,
} from 'lucide-react'
import { BRAND } from '@/lib/brand'

interface Spot {
  Icon: React.ElementType
  /** top / left as percentages — kept responsive */
  top: string
  left: string
  /** brand colour key for the tint */
  color: string
  /** size in px */
  size: number
  /** which orbit animation to use */
  orbit: 'a' | 'b' | 'c'
  /** animation delay so neighbouring icons aren't in sync */
  delay: number
  /** tile size in px */
  tile: number
}

const SPOTS: Spot[] = [
  // Left column
  { Icon: Users,         top: '12%', left: '6%',  color: BRAND.primary, size: 18, tile: 44, orbit: 'a', delay: 0 },
  { Icon: DollarSign,    top: '30%', left: '3%',  color: BRAND.emerald, size: 16, tile: 38, orbit: 'b', delay: -2 },
  { Icon: Kanban,        top: '54%', left: '8%',  color: BRAND.violet,  size: 18, tile: 44, orbit: 'c', delay: -5 },
  { Icon: MessageSquare, top: '74%', left: '4%',  color: BRAND.cyan,    size: 14, tile: 34, orbit: 'a', delay: -1 },

  // Right column
  { Icon: BarChart3,     top: '10%', left: '88%', color: BRAND.amber,   size: 18, tile: 44, orbit: 'b', delay: -3 },
  { Icon: Mail,          top: '28%', left: '92%', color: BRAND.fuchsia, size: 16, tile: 38, orbit: 'c', delay: -6 },
  { Icon: ShoppingCart,  top: '50%', left: '90%', color: BRAND.pink,    size: 18, tile: 44, orbit: 'a', delay: -4 },
  { Icon: Calendar,      top: '72%', left: '86%', color: BRAND.primary, size: 14, tile: 34, orbit: 'b', delay: -7 },

  // Mid-edges (further out, smaller, more transparent)
  { Icon: Briefcase,     top: '4%',  left: '36%', color: BRAND.violet,  size: 14, tile: 32, orbit: 'c', delay: -8 },
  { Icon: FileText,      top: '6%',  left: '64%', color: BRAND.cyan,    size: 14, tile: 32, orbit: 'a', delay: -2 },
  { Icon: Database,      top: '82%', left: '38%', color: BRAND.emerald, size: 14, tile: 32, orbit: 'b', delay: -5 },
  { Icon: Receipt,       top: '84%', left: '62%', color: BRAND.amber,   size: 14, tile: 32, orbit: 'c', delay: -9 },
  { Icon: Box,           top: '24%', left: '18%', color: BRAND.fuchsia, size: 12, tile: 28, orbit: 'a', delay: -6 },
  { Icon: Headphones,    top: '60%', left: '78%', color: BRAND.pink,    size: 12, tile: 28, orbit: 'b', delay: -3 },
]

export function FloatingIcons() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {SPOTS.map(({ Icon, top, left, color, size, tile, orbit, delay }, i) => (
        <div
          key={i}
          className={`absolute float-${orbit}`}
          style={{
            top, left,
            animationDelay: `${delay}s`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {/* Tile — soft brand-tinted bg, faint border, dropped shadow */}
          <div
            className="flex items-center justify-center rounded-2xl border backdrop-blur-md shadow-sm"
            style={{
              width: tile,
              height: tile,
              backgroundColor: `${color}14`,    // ~8 % alpha tint
              borderColor: `${color}33`,        // ~20 % alpha border
            }}
          >
            <Icon style={{ color, width: size, height: size }} strokeWidth={1.75} />
          </div>
        </div>
      ))}
    </div>
  )
}
