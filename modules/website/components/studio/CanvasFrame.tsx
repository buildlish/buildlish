'use client'

import { useEffect, useRef } from 'react'

interface CanvasFrameProps {
  previewBaseUrl: string
  pagePath: string
  selectedNodeId: string | null
}

/**
 * The canvas iframe — shows the live preview of the page being edited.
 * Posts the selected node id into the iframe so it can highlight it.
 */
export function CanvasFrame({ previewBaseUrl, pagePath, selectedNodeId }: CanvasFrameProps) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame?.contentWindow) return
    frame.contentWindow.postMessage({ type: 'studio:select', nodeId: selectedNodeId }, '*')
  }, [selectedNodeId])

  const src = `${previewBaseUrl.replace(/\/$/, '')}${pagePath.startsWith('/') ? pagePath : `/${pagePath}`}`

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#0b1220', padding: 16 }}>
      <div style={{ height: '100%', width: '100%', background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.4)' }}>
        <iframe
          id="studio-canvas"
          ref={frameRef}
          src={src}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          title="canvas-preview"
        />
      </div>
    </div>
  )
}
