import React, { useCallback, useEffect, useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Palette,
  Sun,
  Moon,
  Monitor,
  RotateCcw,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

// ── Types ──

interface ThemeCustomizerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type ColorScheme =
  | 'zinc'
  | 'slate'
  | 'stone'
  | 'rose'
  | 'blue'
  | 'green'
  | 'orange'
  | 'violet'

type ThemeMode = 'light' | 'dark' | 'system'
type FontFamily = 'inter' | 'system' | 'mono'
type SidebarStyle = 'default' | 'compact'

interface ThemePrefs {
  colorScheme: ColorScheme
  radius: number
  mode: ThemeMode
  font: FontFamily
  sidebarStyle: SidebarStyle
}

// ── Constants ──

const STORAGE_KEY = 'buildlish-theme-prefs'

const DEFAULT_PREFS: ThemePrefs = {
  colorScheme: 'zinc',
  radius: 0.5,
  mode: 'system',
  font: 'inter',
  sidebarStyle: 'default',
}

const COLOR_PALETTES: Record<
  ColorScheme,
  { label: string; primary: string; swatches: string[] }
> = {
  zinc: {
    label: 'Zinc',
    primary: '240 5.9% 10%',
    swatches: ['#18181b', '#3f3f46', '#a1a1aa', '#f4f4f5'],
  },
  slate: {
    label: 'Slate',
    primary: '215.4 16.3% 46.9%',
    swatches: ['#64748b', '#475569', '#94a3b8', '#f1f5f9'],
  },
  stone: {
    label: 'Stone',
    primary: '25 5.3% 44.7%',
    swatches: ['#78716c', '#57534e', '#a8a29e', '#f5f5f4'],
  },
  rose: {
    label: 'Rose',
    primary: '346.8 77.2% 49.8%',
    swatches: ['#e11d48', '#be123c', '#fb7185', '#fff1f2'],
  },
  blue: {
    label: 'Blue',
    primary: '221.2 83.2% 53.3%',
    swatches: ['#3b82f6', '#2563eb', '#93c5fd', '#eff6ff'],
  },
  green: {
    label: 'Green',
    primary: '142.1 76.2% 36.3%',
    swatches: ['#16a34a', '#15803d', '#86efac', '#f0fdf4'],
  },
  orange: {
    label: 'Orange',
    primary: '24.6 95% 53.1%',
    swatches: ['#f97316', '#ea580c', '#fdba74', '#fff7ed'],
  },
  violet: {
    label: 'Violet',
    primary: '262.1 83.3% 57.8%',
    swatches: ['#8b5cf6', '#7c3aed', '#c4b5fd', '#f5f3ff'],
  },
}

const FONT_MAP: Record<FontFamily, string> = {
  inter: '"Inter", ui-sans-serif, system-ui, sans-serif',
  system: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace',
}

// ── Helpers ──

function loadPrefs(): ThemePrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PREFS }
}

function savePrefs(prefs: ThemePrefs): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
}

function getSystemMode(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function applyPrefs(prefs: ThemePrefs): void {
  const root = document.documentElement

  // Color scheme
  const palette = COLOR_PALETTES[prefs.colorScheme]
  if (palette) {
    root.style.setProperty('--primary', palette.primary)
    root.style.setProperty('--primary-foreground', '0 0% 98%')
  }

  // Radius
  root.style.setProperty('--radius', `${prefs.radius}rem`)

  // Mode
  const effectiveMode =
    prefs.mode === 'system' ? getSystemMode() : prefs.mode
  root.classList.toggle('dark', effectiveMode === 'dark')

  // Font
  document.body.style.fontFamily = FONT_MAP[prefs.font]

  // Sidebar style
  root.setAttribute('data-sidebar-style', prefs.sidebarStyle)
}

// ── Component ──

export const ThemeCustomizer: React.FC<ThemeCustomizerProps> = ({
  open,
  onOpenChange,
}) => {
  const { t } = useTranslation()
  const [prefs, setPrefs] = useState<ThemePrefs>(loadPrefs)

  // Apply on mount + when prefs change
  useEffect(() => {
    applyPrefs(prefs)
    savePrefs(prefs)
  }, [prefs])

  // Listen for system color scheme changes when mode is "system"
  useEffect(() => {
    if (prefs.mode !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyPrefs(prefs)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [prefs])

  const update = useCallback(
    (patch: Partial<ThemePrefs>) =>
      setPrefs((prev) => ({ ...prev, ...patch })),
    []
  )

  const reset = useCallback(() => {
    setPrefs({ ...DEFAULT_PREFS })
  }, [])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[380px] overflow-y-auto sm:max-w-[380px]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" />
            {t('base.theme.customizer') || 'Theme Customizer'}
          </SheetTitle>
          <SheetDescription>
            {t('base.theme.customizer_description') ||
              'Customize the look and feel of the application.'}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* ── Live Preview ── */}
          <Card>
            <CardContent className="p-4">
              <p className="mb-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t('base.theme.preview') || 'Preview'}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <Button size="sm">
                  {t('base.theme.button') || 'Button'}
                </Button>
                <Button size="sm" variant="outline">
                  {t('base.theme.outline') || 'Outline'}
                </Button>
                <Badge>{t('base.theme.badge') || 'Badge'}</Badge>
                <Badge variant="secondary">
                  {t('base.theme.secondary') || 'Secondary'}
                </Badge>
              </div>
              <div className="mt-3 rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {t('base.theme.card_title') || 'Card Title'}
                </p>
                <p className="text-muted-foreground">
                  {t('base.theme.card_description') ||
                    'This is how your content will look.'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* ── Color Scheme ── */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">
              {t('base.theme.color_scheme') || 'Color Scheme'}
            </Label>
            <div className="grid grid-cols-4 gap-2">
              {(Object.keys(COLOR_PALETTES) as ColorScheme[]).map(
                (scheme) => {
                  const p = COLOR_PALETTES[scheme]
                  const active = prefs.colorScheme === scheme
                  return (
                    <button
                      key={scheme}
                      type="button"
                      onClick={() => update({ colorScheme: scheme })}
                      className={cn(
                        'relative flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors hover:bg-accent',
                        active && 'border-primary ring-1 ring-primary'
                      )}
                    >
                      <div className="grid grid-cols-2 gap-0.5">
                        {p.swatches.map((color, i) => (
                          <span
                            key={i}
                            className="h-4 w-4 rounded-sm"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-medium leading-none">
                        {p.label}
                      </span>
                      {active && (
                        <Check className="absolute -top-1 -end-1 h-3.5 w-3.5 rounded-full bg-primary text-primary-foreground p-0.5" />
                      )}
                    </button>
                  )
                }
              )}
            </div>
          </div>

          <Separator />

          {/* ── Radius ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">
                {t('base.theme.radius') || 'Radius'}
              </Label>
              <span className="text-xs text-muted-foreground">
                {prefs.radius}rem
              </span>
            </div>
            <Slider
              value={[prefs.radius]}
              min={0}
              max={1}
              step={0.25}
              onValueChange={([val]) => update({ radius: val })}
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>0</span>
              <span>0.25</span>
              <span>0.5</span>
              <span>0.75</span>
              <span>1.0</span>
            </div>
          </div>

          <Separator />

          {/* ── Mode ── */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">
              {t('base.theme.mode') || 'Mode'}
            </Label>
            <div className="flex gap-2">
              {(
                [
                  { value: 'light', icon: Sun, label: 'Light' },
                  { value: 'dark', icon: Moon, label: 'Dark' },
                  { value: 'system', icon: Monitor, label: 'System' },
                ] as const
              ).map(({ value, icon: Icon, label }) => (
                <Button
                  key={value}
                  type="button"
                  variant={prefs.mode === value ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1 gap-1.5"
                  onClick={() => update({ mode: value })}
                >
                  <Icon className="h-4 w-4" />
                  {t(`base.theme.mode_${value}`) || label}
                </Button>
              ))}
            </div>
          </div>

          <Separator />

          {/* ── Font ── */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">
              {t('base.theme.font') || 'Font'}
            </Label>
            <Select
              value={prefs.font}
              onValueChange={(val: FontFamily) => update({ font: val })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inter">Inter</SelectItem>
                <SelectItem value="system">
                  {t('base.theme.font_system') || 'System'}
                </SelectItem>
                <SelectItem value="mono">
                  {t('base.theme.font_mono') || 'Mono'}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* ── Sidebar Style ── */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">
              {t('base.theme.sidebar_style') || 'Sidebar Style'}
            </Label>
            <div className="flex gap-2">
              {(
                [
                  { value: 'default' as const, label: 'Default' },
                  { value: 'compact' as const, label: 'Compact' },
                ] as const
              ).map(({ value, label }) => (
                <Button
                  key={value}
                  type="button"
                  variant={
                    prefs.sidebarStyle === value ? 'default' : 'outline'
                  }
                  size="sm"
                  className="flex-1"
                  onClick={() => update({ sidebarStyle: value })}
                >
                  {t(`base.theme.sidebar_${value}`) || label}
                </Button>
              ))}
            </div>
          </div>

          <Separator />

          {/* ── Reset ── */}
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={reset}
          >
            <RotateCcw className="h-4 w-4" />
            {t('base.theme.reset') || 'Reset to Defaults'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
