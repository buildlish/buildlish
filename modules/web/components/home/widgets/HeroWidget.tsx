/**
 * HeroWidget — greeting + brand command bar.
 *
 * Self-contained: pulls the active brand name, the current user's first
 * name, and a time-of-day greeting. Nothing about the user or brand is
 * passed in as a prop — the widget reads from BrandContext / AppContext
 * directly, which means it works the same whether it's the first
 * widget in a default layout or the only widget in a stripped-down
 * portal layout.
 *
 * The search input exposes a window-level ⌘K listener while mounted so
 * the user can summon focus from anywhere. We register the listener
 * once via a useEffect and dispose it on unmount so layouts that omit
 * the hero don't end up with a dangling keybinding.
 */
import React, { useEffect, useRef } from 'react'
import { Input } from '@/components/ui/input'
import { Search, Command } from 'lucide-react'
import { motion } from 'framer-motion'
import { useCurrentUser } from '@/core/AppContext'
import { useBrand } from '@/core/BrandContext'
import { useTranslation } from '@/lib/i18n'
import type { HomeWidgetProps } from '@/core/HomeRegistry'

/**
 * Time-of-day → translation key. The actual English / Arabic / … text
 * lives in `modules/base/i18n/<locale>.ts` under these keys, so locale
 * change picks up the right wording without component changes. If you
 * want a tenant-specific override (e.g. "Welcome back, friend"), set
 * `CompanyTheme.metadata.homeCopy.greeting` instead.
 */
function greetingKey(): string {
  const h = new Date().getHours()
  if (h < 5)  return 'base.home.greeting.late_night'
  if (h < 12) return 'base.home.greeting.morning'
  if (h < 17) return 'base.home.greeting.afternoon'
  if (h < 22) return 'base.home.greeting.evening'
  return 'base.home.greeting.late_evening'
}

/** Substitute `{brand}` / `{name}` tokens in admin-authored copy. */
function interpolate(s: string, vars: { brand: string; name: string }): string {
  return s.replace('{brand}', vars.brand).replace('{name}', vars.name)
}

export interface HeroWidgetConfig {
  /** Override the auto-derived greeting. */
  greeting?: string
  /** Headline above the search bar. Supports `{brand}` and `{name}` tokens. */
  headline?: string
  /** Placeholder text inside the command bar. */
  placeholder?: string
  /** Two-way bound search query — when present, parent owns the state. */
  query?: string
  /** Setter for the controlled query. */
  onQueryChange?: (q: string) => void
}

export const HeroWidget: React.FC<HomeWidgetProps> = ({ config }) => {
  const user = useCurrentUser()
  const { brand } = useBrand()
  const { t } = useTranslation()
  const ref = useRef<HTMLInputElement | null>(null)

  const c = (config || {}) as HeroWidgetConfig
  const firstName = (user?.firstName || user?.displayName || user?.username || '').split(' ')[0] || ''
  const vars = { brand: brand.brandName, name: firstName }

  // Two layers per string: brand override (per-tenant, settable via
  // CompanyTheme.metadata.homeCopy) → translation. English defaults
  // live in modules/base/i18n/en_US.ts; locales add their own keys.
  // The widget-config layer (c.greeting / c.headline / c.placeholder)
  // still wins above both — it's a static layout escape hatch, not a
  // runtime fallback.
  const greetingText = c.greeting
    ?? (brand.homeGreeting && interpolate(brand.homeGreeting, vars))
    ?? t(greetingKey())

  const headlineTemplate = c.headline
    ?? brand.homeHeadline
    ?? t('base.home.hero.headline')
  const headline = interpolate(headlineTemplate, vars)
  const headlineParts = headline.split(brand.brandName)

  const placeholderText = c.placeholder
    ?? (brand.homePlaceholder && interpolate(brand.homePlaceholder, vars))
    ?? t('base.home.hero.placeholder')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <p className="text-sm text-muted-foreground mb-1.5">
        {greetingText}{firstName && `, ${firstName}`}
      </p>
      <h1 className="text-2xl md:text-3xl font-semibold tracking-tight mb-6">
        {headlineParts.map((part, i) => (
          <React.Fragment key={i}>
            {part}
            {i < headlineParts.length - 1 && (
              <span className="text-primary">{brand.brandName}</span>
            )}
          </React.Fragment>
        ))}
      </h1>

      <div className="relative max-w-2xl">
        <Search className="absolute start-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          ref={ref}
          placeholder={placeholderText}
          value={c.query ?? ''}
          onChange={(e) => c.onQueryChange?.(e.target.value)}
          className="ps-11 pe-20 h-12 text-base rounded-2xl bg-card/80 backdrop-blur-xl shadow-sm border-border/60 focus-visible:ring-2 focus-visible:ring-primary/30"
        />
        <kbd className="absolute end-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/60 px-1.5 h-6 text-[10px] font-mono text-muted-foreground">
          <Command className="h-3 w-3" /> K
        </kbd>
      </div>
    </motion.div>
  )
}
