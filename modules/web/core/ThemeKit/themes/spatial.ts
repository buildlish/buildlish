/**
 * Spatial — Buildlish's own theme.
 *
 * Apple-Vision-Pro-era visual language: pure neutral surfaces, generous
 * breathing room, a single sky-bloom ambient gradient as the only
 * brand color. Type whispers (Inter Tight 600 with weight-300 contrast
 * inside the same headline). Soft layered shadows. No accents
 * competing for attention.
 *
 * Authored directly rather than vendored — Spatial is Buildlish's
 * primary brand, so it owns the canonical token names. Other vendored
 * themes (stripe, linear, …) remain available as alternatives.
 *
 * The full brand guide lives at /BRAND.html.
 */

export const css = `
/* ─────────────────────────────────────────────────────────────────
 * Spatial — Buildlish Brand v2.0
 *
 * Inspired by the Apple Vision Pro era: pure surfaces, soft 3D depth,
 * ambient gradients used as atmosphere only — never as solid fills.
 * Type whispers. Restraint is the brand.
 * ───────────────────────────────────────────────────────────────── */
:root {
  /* ── Surfaces ─────────────────────────────────────────────────── */
  --bg:           #f4f4f7;          /* default page canvas */
  --surface:      #ffffff;          /* lifted cards, modals, sticky chrome */
  --surface-warm: #fbfbfd;          /* hover state on cards, alt rows */
  --surface-2:    #ffffff;          /* alias for cards on canvas */
  --surface-3:    #f4f4f7;          /* alias for nested surfaces */

  /* ── Foreground / text ────────────────────────────────────────── */
  --fg:    #0a0a0d;                 /* ink — headlines, primary buttons, fine type */
  --fg-2:  #1a1a1f;                 /* near-ink — body emphasis, sub-headings */
  --muted: #5b5b66;                 /* slate — body, secondary labels */
  --meta:  #8e8e99;                 /* slate-2 — captions, meta lines */

  /* ── Borders ──────────────────────────────────────────────────── */
  --border:      rgba(10, 10, 13, 0.08);
  --border-soft: rgba(10, 10, 13, 0.04);

  /* ── Accents ──────────────────────────────────────────────────── */
  /* Sky and Bloom never appear as solid fills — only as ambient
   * gradients, focus rings, and gradient buttons. The brand colour
   * IS the blend, not either endpoint. */
  --accent:        #0a0a0d;          /* primary CTA — ink, not chroma */
  --accent-on:     #ffffff;
  --accent-hover:  #1a1a1f;
  --accent-active: #2a2a31;

  --accent-sky:    #78c8ff;
  --accent-bloom:  #ffb4d2;
  --accent-amber:  #ffd58a;
  --accent-mint:   #aef0d8;

  /* The signature gradient — used as the ONLY chromatic moment.
   * Reserved for the hero halo, the prompt-input focus ring, and
   * the secondary "magic" button. Anything else, use --accent (ink). */
  --accent-glow:   linear-gradient(135deg, var(--accent-sky), var(--accent-bloom));

  /* ── Semantic states ──────────────────────────────────────────── */
  --success: #34d8c4;                /* mint — gentle, never a saturated green */
  --warn:    #ffd58a;                /* amber */
  --danger:  #ff7777;                /* coral red — softer than fire red */
  --info:    var(--accent-sky);

  /* ── Typography ───────────────────────────────────────────────── */
  --font-display: 'Inter Tight', system-ui, -apple-system, sans-serif;
  --font-body:    'Inter', system-ui, -apple-system, sans-serif;
  --font-mono:    'Geist Mono', 'JetBrains Mono', ui-monospace, monospace;

  /* Type scale — Spatial favours large display sizes with weight 600
   * (not 700 — Apple-style restraint), and oversized whitespace. */
  --text-xs:   11px;
  --text-sm:   13px;
  --text-base: 15px;
  --text-lg:   18px;
  --text-xl:   22px;
  --text-2xl:  32px;
  --text-3xl:  48px;
  --text-4xl:  64px;
  --text-hero: 96px;                 /* extra — Spatial hero ceiling */

  --leading-body:     1.55;
  --leading-tight:    1.0;
  --tracking-display: -0.045em;      /* tight, signature kerning */

  /* ── Spacing ──────────────────────────────────────────────────── */
  --space-1:  4px;
  --space-2:  8px;
  --space-3:  12px;
  --space-4:  16px;
  --space-5:  24px;
  --space-6:  32px;
  --space-8:  48px;
  --space-12: 80px;                  /* Spatial = generous breathing */

  --section-y-desktop: 120px;
  --section-y-tablet:  80px;
  --section-y-phone:   56px;

  /* ── Radii ────────────────────────────────────────────────────── */
  --radius-sm:   10px;               /* buttons, inputs, badges */
  --radius-md:   16px;               /* cards */
  --radius-lg:   24px;               /* hero cards, featured surfaces */
  --radius-xl:   32px;               /* full-bleed frames */
  --radius-pill: 9999px;

  /* ── Elevation ────────────────────────────────────────────────── */
  --elev-flat:   none;
  --elev-ring:   0 0 0 1px var(--border);
  --elev-raised: 0 1px 0 rgba(255, 255, 255, 0.6) inset,
                 0 8px 24px -8px rgba(10, 10, 13, 0.10);
  --elev-card:   0 1px 0 rgba(255, 255, 255, 0.8) inset,
                 0 24px 60px -24px rgba(10, 10, 13, 0.16);
  --elev-hero:   0 1px 0 rgba(255, 255, 255, 0.9) inset,
                 0 60px 120px -40px rgba(10, 10, 13, 0.18);

  --focus-ring:  0 0 0 4px rgba(120, 200, 255, 0.25);

  /* ── Motion ───────────────────────────────────────────────────── */
  --motion-fast:  200ms;
  --motion-base:  300ms;
  --motion-slow:  600ms;
  --ease-spatial: cubic-bezier(0.22, 1, 0.36, 1);
}

/* Dark variant — Spatial in night mode keeps the same restraint.
 * Used when [data-bl-theme-mode="dark"] is set on the host element. */
[data-bl-theme-mode='dark'] {
  --bg:           #0a0a0d;
  --surface:      #15151a;
  --surface-warm: #1c1c22;
  --surface-2:    #15151a;
  --surface-3:    #0a0a0d;

  --fg:    #f4f4f7;
  --fg-2:  #e0e0e6;
  --muted: #8e8e99;
  --meta:  #5b5b66;

  --border:      rgba(255, 255, 255, 0.10);
  --border-soft: rgba(255, 255, 255, 0.05);

  --accent:        #ffffff;
  --accent-on:     #0a0a0d;
  --accent-hover:  #f4f4f7;
  --accent-active: #e0e0e6;

  --elev-raised: 0 1px 0 rgba(255, 255, 255, 0.05) inset,
                 0 8px 24px -8px rgba(0, 0, 0, 0.5);
  --elev-card:   0 1px 0 rgba(255, 255, 255, 0.06) inset,
                 0 24px 60px -24px rgba(0, 0, 0, 0.6);
}

/* Reduced motion — Spatial leans on subtle drift; honour the
 * system preference. */
@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-fast: 0ms;
    --motion-base: 0ms;
    --motion-slow: 0ms;
  }
}
`
