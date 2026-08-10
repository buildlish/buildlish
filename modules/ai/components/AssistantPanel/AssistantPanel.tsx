'use client'

/**
 * AssistantPanel — Buildlish's Claude/Bolt-style assistant surface.
 *
 * Docks on the right edge of the app shell. Non-blocking: the rest of
 * the workspace stays visible and interactive alongside the panel so
 * the user can keep clicking around while Yahya streams. The AppShell
 * reserves space for the panel via the `--assistant-dock-width` CSS
 * var so layout stays in sync.
 *
 * Split-screen:
 *   • LEFT  — ChatStream + Composer
 *   • RIGHT — ArtifactCanvas (live view / dashboard / form / code /
 *             approval / workflow visualisation)
 *
 * Single mount point. Opened via:
 *   • the AssistantTrigger floating button in the shell
 *   • Cmd+K / Ctrl+K shortcut
 *   • programmatic: `openAssistant({ withMessage: '…' })`
 *
 * State is global-ish — held in a Zustand store so any component in
 * the shell can pipe context ("I'm looking at the Invoices list") to
 * the agent and get a follow-up rendered without losing scroll.
 */
import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Maximize2, Minimize2, PanelRightClose, PenSquare, History, MoreHorizontal } from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'
import { ChatStream } from './ChatStream'
import { Composer } from './Composer'
import { ArtifactCanvas } from './ArtifactCanvas'
import { ModelSelector } from './ModelSelector'
import { YahyaMark } from './YahyaMark'

// Width the panel reserves on the right of the shell when docked.
// Kept in sync with the max-w-[440px] class below. The host shell reads
// this var so the workspace content shrinks instead of being covered.
const DOCK_WIDTH_PX = 440
const ARTIFACT_DOCK_WIDTH_PX = 880

export function AssistantPanel() {
  const { open, close, fullscreen, toggleFullscreen, currentArtifact } = useAssistant()

  // Cmd+K toggles the panel. Esc closes it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        useAssistant.getState().toggle()
      }
      if (e.key === 'Escape' && useAssistant.getState().open) {
        useAssistant.getState().close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Publish the reserved dock width to the document so the AppShell can
  // pad its workspace content. Cleared on close so the workspace
  // reclaims the full width.
  useEffect(() => {
    const root = document.documentElement
    if (!open || fullscreen) {
      root.style.removeProperty('--assistant-dock-width')
      return
    }
    const width = currentArtifact ? ARTIFACT_DOCK_WIDTH_PX : DOCK_WIDTH_PX
    root.style.setProperty('--assistant-dock-width', `${width}px`)
    return () => { root.style.removeProperty('--assistant-dock-width') }
  }, [open, fullscreen, currentArtifact])

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="panel"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          // Docked on the right. Non-blocking: no backdrop, no onClick
          // dismiss, no z-index above the shell chrome. The host shell
          // reserves space for this width so the workspace UI stays
          // visible to the LEFT of the panel and remains interactive.
          // Fullscreen still expands to cover everything (kept for the
          // "expand the artifact canvas" affordance).
          className={`fixed top-0 right-0 bottom-0 z-40 flex flex-col bg-background border-l border-foreground/10 shadow-xl
            ${fullscreen ? 'w-full' : currentArtifact ? 'w-full max-w-[1280px]' : 'w-full max-w-[440px]'}`}
        >
          <PanelHeader
            hasArtifact={!!currentArtifact}
            fullscreen={fullscreen}
            onToggleFullscreen={toggleFullscreen}
            onClose={close}
          />

          <div className="flex-1 flex min-h-0">
            {/* LEFT — chat */}
            <div className={`${currentArtifact ? 'w-[420px] border-r border-foreground/10' : 'flex-1'} flex flex-col min-h-0`}>
              <ChatStream />
              <Composer />
            </div>

            {/* RIGHT — artifact canvas (only when there's something to show) */}
            {currentArtifact && (
              <div className="flex-1 min-w-0 bg-foreground/[0.015]">
                <ArtifactCanvas artifact={currentArtifact} />
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

function PanelHeader({
  hasArtifact, fullscreen, onToggleFullscreen, onClose,
}: {
  hasArtifact: boolean
  fullscreen: boolean
  onToggleFullscreen: () => void
  onClose: () => void
}) {
  // Chrome modeled on ClickUp Brain Max: left = new-chat + history,
  // centre = model selector pill, right = more + collapse.
  return (
    <header className="h-11 px-2 border-b border-foreground/10 flex items-center justify-between gap-2 bg-background/80 backdrop-blur-xl">
      <div className="flex items-center gap-0.5 shrink-0">
        <IconBtn label="New chat" onClick={() => useAssistant.setState({ turns: [], currentArtifact: null })}>
          <PenSquare className="h-4 w-4" />
        </IconBtn>
        <IconBtn label="History">
          <History className="h-4 w-4" />
        </IconBtn>
      </div>

      {/* Center cluster — YahyaMark + ModelSelector. min-w-0 + flex-1
          so the pill truncates inside the available space instead of
          pushing the right cluster off the edge. */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-center">
        <YahyaMark size={16} />
        <div className="min-w-0">
          <ModelSelector />
        </div>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <IconBtn label="More">
          <MoreHorizontal className="h-4 w-4" />
        </IconBtn>
        {hasArtifact && (
          <IconBtn label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={onToggleFullscreen}>
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </IconBtn>
        )}
        <IconBtn label="Collapse" onClick={onClose}>
          <PanelRightClose className="h-4 w-4" />
        </IconBtn>
        <IconBtn label="Close" onClick={onClose} className="md:hidden">
          <X className="h-4 w-4" />
        </IconBtn>
      </div>
    </header>
  )
}

function IconBtn({
  children, onClick, label, className = '',
}: { children: React.ReactNode; onClick?: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`h-8 w-8 rounded-md flex items-center justify-center hover:bg-foreground/[0.05] text-foreground/55 hover:text-foreground ${className}`}
    >
      {children}
    </button>
  )
}
