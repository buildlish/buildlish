/**
 * Built-in theme pack — 10 themes vendored from open-design (Apache-2.0).
 *
 * Each theme adopts the open-design token vocabulary directly so the
 * 142 other systems in the upstream catalog can be lifted into the
 * registry without code changes — just drop another `themes/<id>.ts`
 * and call `ThemeRegistry.register({ … })`.
 *
 * Calling `registerBuiltinThemes()` (from bootstrap.ts at boot time)
 * registers every theme below into ThemeRegistry. The first theme
 * registered becomes the default until a persona or user explicitly
 * picks another.
 */

import { ThemeRegistry } from '../ThemeRegistry'
import { css as spatialCss } from './spatial'    /* Buildlish's own brand */
import { css as stripeCss }  from './stripe'
import { css as linearCss }  from './linear'
import { css as notionCss }  from './notion'
import { css as vercelCss }  from './vercel'
import { css as appleCss }   from './apple'
import { css as airbnbCss }  from './airbnb'
import { css as cursorCss }  from './cursor'
import { css as claudeCss }  from './claude'
import { css as arcCss }     from './arc'
import { css as bentoCss }   from './bento'

interface BuiltinSpec {
  id: string
  name: string
  description: string
  category: 'Buildlish' | 'Premium' | 'Editorial' | 'Developer' | 'Friendly' | 'Playful'
  mode: 'light' | 'dark' | 'both'
  css: string
}

const BUILTINS: BuiltinSpec[] = [
  {
    id: 'spatial',
    name: 'Spatial',
    description: 'Buildlish v2.0 — Apple-Vision-Pro-era restraint. Pure neutral surfaces, generous breathing room, sky-bloom ambient gradient as the only chromatic moment. Type whispers.',
    category: 'Buildlish',
    mode: 'both',
    css: spatialCss,
  },
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Premium fintech — signature violet, navy headings, blue-tinted shadows. Weight-300 display type with sohne-var stylistic set.',
    category: 'Premium',
    mode: 'light',
    css: stripeCss,
  },
  {
    id: 'linear',
    name: 'Linear',
    description: 'Editorial dark — aurora purple over near-black, mono-spaced labels, restrained motion. The product-team gold standard.',
    category: 'Editorial',
    mode: 'dark',
    css: linearCss,
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Warm minimal — cream surfaces, deep ink text, a single accent. The friendliest workspace shell.',
    category: 'Editorial',
    mode: 'light',
    css: notionCss,
  },
  {
    id: 'vercel',
    name: 'Vercel',
    description: 'Sharp technical — pure black-and-white, geometric mark, theme-switchable. Restraint as a flex.',
    category: 'Developer',
    mode: 'both',
    css: vercelCss,
  },
  {
    id: 'apple',
    name: 'Apple',
    description: 'Premium minimal — generous whitespace, SF Pro stack, soft elevation. The desktop OS look.',
    category: 'Premium',
    mode: 'light',
    css: appleCss,
  },
  {
    id: 'airbnb',
    name: 'Airbnb',
    description: 'Warm friendly — coral accent, rounded edges, photographic warmth. Cesti-friendly hospitality.',
    category: 'Friendly',
    mode: 'light',
    css: airbnbCss,
  },
  {
    id: 'cursor',
    name: 'Cursor',
    description: 'Developer dark — IDE-grade contrast, electric accents, dense monospace. Built for power users.',
    category: 'Developer',
    mode: 'dark',
    css: cursorCss,
  },
  {
    id: 'claude',
    name: 'Claude',
    description: 'Warm editorial — cream + tan surfaces, serif display, ink-on-paper feel. The conversational ergonomic.',
    category: 'Editorial',
    mode: 'light',
    css: claudeCss,
  },
  {
    id: 'arc',
    name: 'Arc',
    description: 'Vibrant browser — gradient accents, glass blur, soft shadows. Playful but refined.',
    category: 'Playful',
    mode: 'light',
    css: arcCss,
  },
  {
    id: 'bento',
    name: 'Bento',
    description: 'Playful colorful — bold blocks, candy palette, soft shadows. For dashboards that want to feel alive.',
    category: 'Playful',
    mode: 'light',
    css: bentoCss,
  },
]

/** Register every built-in theme into ThemeRegistry. */
export function registerBuiltinThemes(): void {
  for (const t of BUILTINS) {
    ThemeRegistry.register({
      id:          t.id,
      name:        t.name,
      description: t.description,
      category:    t.category,
      mode:        t.mode,
      module:      '@buildlish/module-web',
      css:         t.css,
    })
  }
  // Default to Spatial — Buildlish's own brand. Mode: 'both' renders
  // sensibly under either light or dark system preference. Tenants
  // and personas can opt into any other registered theme via
  // metadata.themeId.
  ThemeRegistry.setDefault('spatial')
}

export const BUILTIN_THEME_IDS = BUILTINS.map((t) => t.id)
