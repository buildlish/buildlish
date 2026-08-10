'use client'

import React from 'react'
import { ArtifactBrowser } from '../components/build/ArtifactBrowser'
import { ArtifactEditor } from '../components/build/ArtifactEditor'
import { PreviewPane } from '../components/build/PreviewPane'

/**
 * BuildModeView — full-screen IDE-style shell.
 *
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ ArtifactBrowser │ ArtifactEditor      │ PreviewPane         │
 *   │ (branches +     │ (textarea code)     │ (iframe + tabs +    │
 *   │  files)         │                     │  console + tests)   │
 *   └────────────────────────────────────────────────────────────┘
 *
 * Each pane is independent — the only shared state is
 * `currentArtifactId`. PreviewPane handles its own session
 * lifecycle + iframe wiring; ArtifactEditor handles its own
 * debounced save; ArtifactBrowser handles branch + create.
 *
 * Used by registering with `metadata: { component: 'yahya_build_mode',
 * fullPage: true }` in the menu — the host shell registers
 * ComponentRegistry entry pointing here.
 */
export const BuildModeView: React.FC = () => {
  const [artifactId, setArtifactId] = React.useState<string | null>(null)
  return (
    <div className="flex h-full min-h-0 bg-background">
      <ArtifactBrowser currentArtifactId={artifactId} onSelect={setArtifactId} />
      <ArtifactEditor artifactId={artifactId} />
      <PreviewPane artifactId={artifactId} />
    </div>
  )
}
