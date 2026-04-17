import React from 'react'
import {
  FileCode, Database, LayoutGrid, Zap, FileJson,
  BarChart3, Languages, Route, Layers, FolderCode, Cpu,
} from 'lucide-react'

export function renderContent(text: string) {
  if (!text) return null
  const parts: React.ReactNode[] = []
  const lines = text.split('\n')
  let inCodeBlock = false
  let codeLines: string[] = []
  let codeLang = ''

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    if (line?.startsWith('```')) {
      if (inCodeBlock) {
        parts.push(
          <div key={`code-${i}`} className="my-3 rounded-lg overflow-hidden border border-white/[0.06]">
            {codeLang && (
              <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900 border-b border-white/[0.06]">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">{codeLang}</span>
              </div>
            )}
            <pre className="p-3 overflow-x-auto bg-zinc-950 dark:bg-[#0d0d0d]">
              <code className="text-[12px] leading-5 text-zinc-200 font-mono">{codeLines.join('\n')}</code>
            </pre>
          </div>
        )
        codeLines = []
        codeLang = ''
        inCodeBlock = false
      } else {
        codeLang = line.slice(3).trim()
        inCodeBlock = true
      }
      continue
    }

    if (inCodeBlock) {
      codeLines.push(line || '')
      continue
    }

    // Inline formatting
    let formatted: React.ReactNode = (line || '')
      .replace(/\*\*(.+?)\*\*/g, '⟦B⟧$1⟦/B⟧')
      .replace(/`([^`]+)`/g, '⟦C⟧$1⟦/C⟧')

    if (typeof formatted === 'string' && (formatted.includes('⟦B⟧') || formatted.includes('⟦C⟧'))) {
      const tokens = formatted.split(/(⟦\/?[BC]⟧)/)
      const nodes: React.ReactNode[] = []
      let bold = false
      let code = false
      for (let j = 0; j < tokens.length; j++) {
        const t = tokens[j]
        if (t === '⟦B⟧') { bold = true; continue }
        if (t === '⟦/B⟧') { bold = false; continue }
        if (t === '⟦C⟧') { code = true; continue }
        if (t === '⟦/C⟧') { code = false; continue }
        if (!t) continue
        if (bold) nodes.push(<strong key={j} className="font-semibold">{t}</strong>)
        else if (code) nodes.push(<code key={j} className="px-1.5 py-0.5 bg-zinc-800/60 text-zinc-200 rounded text-[11px] font-mono">{t}</code>)
        else nodes.push(t)
      }
      formatted = <>{nodes}</>
    }

    // List items
    if (typeof formatted === 'string' && /^(\d+\.\s|[-*]\s)/.test(formatted)) {
      const isOrdered = /^\d+\./.test(formatted)
      const content = formatted.replace(/^(\d+\.\s|[-*]\s)/, '')
      parts.push(
        <div key={`l-${i}`} className="flex gap-2 py-0.5">
          <span className="text-muted-foreground shrink-0 w-4 text-right">
            {isOrdered ? (formatted as string).match(/^\d+/)?.[0] + '.' : '•'}
          </span>
          <span>{content}</span>
        </div>
      )
      continue
    }

    parts.push(
      <span key={`l-${i}`}>
        {i > 0 && !inCodeBlock && <br />}
        {formatted}
      </span>
    )
  }

  return <>{parts}</>
}

export function getArtifactIcon(type: string) {
  switch (type) {
    case 'model': return <Database className="h-3.5 w-3.5" />
    case 'view': return <LayoutGrid className="h-3.5 w-3.5" />
    case 'menu': return <Zap className="h-3.5 w-3.5" />
    case 'manifest': return <FileJson className="h-3.5 w-3.5" />
    case 'action': return <Zap className="h-3.5 w-3.5" />
    case 'dashboard': return <BarChart3 className="h-3.5 w-3.5" />
    case 'i18n': return <Languages className="h-3.5 w-3.5" />
    case 'route': return <Route className="h-3.5 w-3.5" />
    case 'data': return <Layers className="h-3.5 w-3.5" />
    case 'index': return <FolderCode className="h-3.5 w-3.5" />
    default: return <FileCode className="h-3.5 w-3.5" />
  }
}

export function getArtifactColor(type: string) {
  switch (type) {
    case 'model': return 'text-blue-400'
    case 'view': return 'text-emerald-400'
    case 'menu': return 'text-amber-400'
    case 'manifest': return 'text-purple-400'
    case 'action': return 'text-orange-400'
    case 'dashboard': return 'text-cyan-400'
    case 'i18n': return 'text-pink-400'
    default: return 'text-zinc-400'
  }
}

export function getArtifactBg(type: string) {
  switch (type) {
    case 'model': return 'bg-blue-500/10 border-blue-500/20'
    case 'view': return 'bg-emerald-500/10 border-emerald-500/20'
    case 'menu': return 'bg-amber-500/10 border-amber-500/20'
    case 'manifest': return 'bg-purple-500/10 border-purple-500/20'
    case 'action': return 'bg-orange-500/10 border-orange-500/20'
    case 'dashboard': return 'bg-cyan-500/10 border-cyan-500/20'
    case 'i18n': return 'bg-pink-500/10 border-pink-500/20'
    default: return 'bg-zinc-500/10 border-zinc-500/20'
  }
}

export function ProviderIcon({ provider, className }: { provider: string; className?: string }) {
  if (provider === 'claude') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h-2v-6h2v6zm4 0h-2v-6h2v6zm-2-8c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z" />
      </svg>
    )
  }
  return <Cpu className={className} />
}
