'use client'

import { useState, useEffect, useCallback } from 'react'
import type { WebNodeData } from '@/lib/api'
import { TreePanel } from './TreePanel'
import { StylePanel } from './StylePanel'
import { AIPanel } from './AIPanel'
import { CanvasFrame } from './CanvasFrame'
import { TopBar } from './TopBar'

interface StudioShellProps {
  pageId: string
  projectId: string
  pagePath: string
  initialNodes: WebNodeData[]
  initialRootNodeId: string | null
  previewBaseUrl: string
}

/**
 * Studio top-level shell — 3-column layout:
 *   [Tree | Canvas | Style/AI]
 * Loads the node tree, holds the selected-node state, and broadcasts edits
 * back to the API + the preview iframe via postMessage.
 */
export function StudioShell({
  pageId,
  projectId,
  pagePath,
  initialNodes,
  initialRootNodeId,
  previewBaseUrl,
}: StudioShellProps) {
  const [nodes, setNodes] = useState<WebNodeData[]>(initialNodes)
  const [rootNodeId, setRootNodeId] = useState<string | null>(initialRootNodeId)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(initialRootNodeId)
  const [rightTab, setRightTab] = useState<'style' | 'ai'>('style')
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/v1/data/web_nodes?pageId=${encodeURIComponent(pageId)}&limit=5000&sort=sortOrder`)
    const json = await res.json().catch(() => null)
    if (json?.data) setNodes(json.data)
  }, [pageId])

  // Sync changes back to the canvas iframe
  useEffect(() => {
    const frame = document.getElementById('studio-canvas') as HTMLIFrameElement | null
    if (!frame?.contentWindow) return
    frame.contentWindow.postMessage({ type: 'studio:sync', nodes, rootNodeId }, '*')
  }, [nodes, rootNodeId])

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null

  const updateNode = useCallback(
    async (id: string, patch: Partial<WebNodeData>) => {
      // Optimistic local update
      setNodes((prev) => prev.map((n) => (n.id === id ? ({ ...n, ...patch } as WebNodeData) : n)))
      await fetch(`/api/v1/data/web_nodes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }).catch(() => {})
    },
    [],
  )

  const onAIComplete = useCallback(
    async (generationOutput: { persistedIds?: string[] }) => {
      await refresh()
      if (generationOutput.persistedIds?.[0]) {
        setSelectedNodeId(generationOutput.persistedIds[0])
      }
    },
    [refresh],
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0f172a', color: '#e2e8f0' }}>
      <TopBar
        pagePath={pagePath}
        busy={busy}
        onRefresh={() => refresh()}
        onPublish={async () => {
          setBusy(true)
          await fetch(`/api/v1/data/web_pages/${pageId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'published', publishedAt: new Date().toISOString() }),
          }).catch(() => {})
          setBusy(false)
        }}
      />
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr 340px', flex: 1, minHeight: 0 }}>
        <aside style={panelStyle('left')}>
          <TreePanel
            nodes={nodes}
            rootNodeId={rootNodeId}
            selectedNodeId={selectedNodeId}
            onSelect={setSelectedNodeId}
          />
        </aside>
        <main style={{ background: '#020617', position: 'relative', overflow: 'hidden' }}>
          <CanvasFrame previewBaseUrl={previewBaseUrl} pagePath={pagePath} selectedNodeId={selectedNodeId} />
        </main>
        <aside style={panelStyle('right')}>
          <div style={tabBarStyle}>
            <button onClick={() => setRightTab('style')} style={tabBtnStyle(rightTab === 'style')}>Style</button>
            <button onClick={() => setRightTab('ai')} style={tabBtnStyle(rightTab === 'ai')}>AI</button>
          </div>
          {rightTab === 'style' ? (
            <StylePanel node={selectedNode} onChange={(patch) => selectedNode && updateNode(selectedNode.id, patch)} />
          ) : (
            <AIPanel pageId={pageId} projectId={projectId} parentNodeId={selectedNodeId} onComplete={onAIComplete} />
          )}
        </aside>
      </div>
    </div>
  )
}

const panelStyle = (side: 'left' | 'right'): React.CSSProperties => ({
  background: '#0b1220',
  borderLeft: side === 'right' ? '1px solid #1e293b' : undefined,
  borderRight: side === 'left' ? '1px solid #1e293b' : undefined,
  overflowY: 'auto',
  fontSize: 13,
})

const tabBarStyle: React.CSSProperties = {
  display: 'flex',
  borderBottom: '1px solid #1e293b',
}

const tabBtnStyle = (active: boolean): React.CSSProperties => ({
  flex: 1,
  padding: '10px 12px',
  background: active ? '#1e293b' : 'transparent',
  color: active ? '#f8fafc' : '#94a3b8',
  border: 'none',
  cursor: 'pointer',
  fontWeight: active ? 600 : 400,
})
