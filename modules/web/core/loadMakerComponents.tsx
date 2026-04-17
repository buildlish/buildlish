import React from 'react'
import { ComponentRegistry } from './ComponentRegistry'

/**
 * Loads custom component definitions from the Maker API
 * and registers them with ComponentRegistry at runtime.
 *
 * Called once at app startup (after auth) from AppShell or main.tsx.
 */

// ── Template Renderers ──────────────────────────────────────────

function createHtmlBlockComponent(config: Record<string, any>) {
  return function HtmlBlock() {
    return <div dangerouslySetInnerHTML={{ __html: config.content || '' }} />
  }
}

function createInfoBannerComponent(config: Record<string, any>) {
  const variantStyles: Record<string, string> = {
    info: 'bg-info/10 text-info border-info/20',
    warning: 'bg-warning/10 text-warning border-warning/20',
    success: 'bg-success/10 text-success border-success/20',
    destructive: 'bg-destructive/10 text-destructive border-destructive/20',
  }

  return function InfoBanner() {
    const [dismissed, setDismissed] = React.useState(false)
    if (dismissed) return null
    const style = variantStyles[config.variant || 'info'] || variantStyles.info
    return (
      <div className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm ${style}`}>
        <span className="flex-1">{config.text}</span>
        {config.dismissible && (
          <button onClick={() => setDismissed(true)} className="text-xs opacity-60 hover:opacity-100">
            Dismiss
          </button>
        )}
      </div>
    )
  }
}

function createActionButtonsComponent(config: Record<string, any>) {
  return function ActionButtons(props: any) {
    const buttons = config.buttons || []
    const handleClick = (btn: any) => {
      switch (btn.action) {
        case 'alert':
          alert(btn.actionConfig?.message || 'Action triggered')
          break
        case 'navigate':
          if (btn.actionConfig?.url) window.location.hash = btn.actionConfig.url
          break
        case 'open_url':
          if (btn.actionConfig?.url) window.open(btn.actionConfig.url, '_blank')
          break
        case 'api_call':
          if (btn.actionConfig?.endpoint) {
            fetch(btn.actionConfig.endpoint, {
              method: btn.actionConfig.method || 'POST',
              headers: { 'Content-Type': 'application/json' },
            }).catch(() => {})
          }
          break
      }
    }

    return (
      <div className="flex items-center gap-1">
        {buttons.map((btn: any, i: number) => (
          <button
            key={i}
            onClick={() => handleClick(btn)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors
              ${btn.variant === 'default' ? 'bg-primary text-primary-foreground hover:bg-primary/90' :
              btn.variant === 'destructive' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' :
              btn.variant === 'secondary' ? 'bg-secondary text-secondary-foreground hover:bg-secondary/80' :
              btn.variant === 'ghost' ? 'hover:bg-accent hover:text-accent-foreground' :
              'border border-input bg-background hover:bg-accent hover:text-accent-foreground'}`}
          >
            {btn.label}
          </button>
        ))}
      </div>
    )
  }
}

function createMetricCardComponent(config: Record<string, any>) {
  return function MetricCard(props: any) {
    const [value, setValue] = React.useState<string | number>('...')

    React.useEffect(() => {
      const endpoint = (config.endpoint || '').replace('{model}', props.model || '')
      if (!endpoint) return
      fetch(endpoint)
        .then((r) => r.json())
        .then((data) => {
          const val = config.valueKey
            ? config.valueKey.split('.').reduce((o: any, k: string) => o?.[k], data)
            : data
          setValue(val ?? '—')
        })
        .catch(() => setValue('—'))
    }, [props.model])

    const formatted = config.format === 'currency'
      ? `$${Number(value).toLocaleString()}`
      : config.format === 'percentage'
      ? `${value}%`
      : String(value)

    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md">
        <span className="text-xs text-muted-foreground">{config.label || 'Metric'}</span>
        <span className="text-sm font-semibold">{formatted}</span>
      </div>
    )
  }
}

function createLinkListComponent(config: Record<string, any>) {
  return function LinkList() {
    const links = config.links || []
    return (
      <div className="space-y-1">
        {config.title && <p className="text-xs font-medium text-muted-foreground mb-1">{config.title}</p>}
        {links.map((link: any, i: number) => (
          <a
            key={i}
            href={link.url || '#'}
            className="flex items-center gap-2 text-sm text-primary hover:underline"
            target={link.url?.startsWith('http') ? '_blank' : undefined}
          >
            {link.label}
          </a>
        ))}
      </div>
    )
  }
}

function createIframeEmbedComponent(config: Record<string, any>) {
  return function IframeEmbed() {
    if (!config.url) return <div className="text-sm text-muted-foreground">No URL configured</div>
    return (
      <iframe
        src={config.url}
        style={{ width: '100%', height: config.height || '400px', border: 'none', borderRadius: '0.5rem' }}
        sandbox={config.sandbox || undefined}
      />
    )
  }
}

function createScriptComponent(config: Record<string, any>) {
  return function ScriptComponent(props: any) {
    const [html, setHtml] = React.useState('')
    React.useEffect(() => {
      try {
        // eslint-disable-next-line no-new-func
        const fn = new Function('props', config.renderCode || 'return ""')
        const result = fn(props)
        setHtml(String(result || ''))
      } catch (err: any) {
        setHtml(`<div style="color:red;font-size:12px">Script error: ${err.message}</div>`)
      }
    }, [props])
    return <div dangerouslySetInnerHTML={{ __html: html }} />
  }
}

// ── Template factory ────────────────────────────────────────────

function createComponentFromConfig(template: string, config: Record<string, any>): React.ComponentType<any> | null {
  switch (template) {
    case 'html_block': return createHtmlBlockComponent(config)
    case 'info_banner': return createInfoBannerComponent(config)
    case 'action_buttons': return createActionButtonsComponent(config)
    case 'metric_card': return createMetricCardComponent(config)
    case 'link_list': return createLinkListComponent(config)
    case 'iframe_embed': return createIframeEmbedComponent(config)
    case 'script': return createScriptComponent(config)
    default: return null
  }
}

// ── Loader ──────────────────────────────────────────────────────

export async function loadMakerComponents(token: string): Promise<void> {
  try {
    const res = await fetch('/api/maker/components', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    if (!data.success || !data.data) return

    for (const raw of data.data) {
      const ops = raw.operations || {}
      if (!ops.enabled) continue

      const key = raw.targetRef
      if (!key) continue

      const mode = ops.mode || 'slot'
      const template = ops.template
      const config = ops.config || {}
      const scope = raw.model
      const priority = raw.sequence || 10

      const component = createComponentFromConfig(template, config)
      if (!component) continue

      const fullKey = scope ? `${key}:${scope}` : key

      switch (mode) {
        case 'slot':
          ComponentRegistry.slot(fullKey, component, { priority, module: 'maker' })
          break
        case 'override':
          ComponentRegistry.override(fullKey, component, { priority, module: 'maker' })
          break
        case 'extend':
          // For extend, the component is treated as a wrapper
          ComponentRegistry.extend(key, (_Original) => component, { priority, module: 'maker' })
          break
      }
    }
  } catch {
    // Silent fail — Maker components are optional
  }
}
