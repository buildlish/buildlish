'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Send, Mic, Paperclip } from 'lucide-react'
import { useAssistant } from '../../hooks/useAssistant'

/**
 * Composer — the input at the bottom of the chat side.
 *
 * Mirrors Claude / Bolt: textarea, paperclip for attachments
 * (placeholder for now), mic for voice (uses the browser
 * SpeechRecognition API when available), submit on Enter
 * (Shift+Enter for newline). Disabled while the assistant is
 * streaming.
 */
export function Composer() {
  const { send, streaming } = useAssistant()
  const [value, setValue] = useState('')
  const { listening, supported, toggle } = useSpeechToText({
    onTranscript: (text) => setValue((v) => (v ? `${v} ${text}` : text)),
  })

  const submit = () => {
    const text = value.trim()
    if (!text || streaming) return
    setValue('')
    send(text)
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit() }}
      className="border-t border-foreground/10 bg-background p-3"
    >
      <div className="rounded-xl border border-foreground/15 bg-foreground/[0.015] focus-within:border-foreground/35 focus-within:bg-background transition-colors">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          placeholder={
            streaming ? 'Assistant is replying…'
              : listening ? 'Listening… speak now.'
                : 'Ask anything · Cmd+K to focus'
          }
          rows={2}
          disabled={streaming}
          className="w-full resize-none bg-transparent px-3.5 py-2.5 text-sm placeholder:text-foreground/40 focus:outline-none disabled:opacity-60"
        />
        <div className="flex items-center justify-between px-2 pb-2">
          <div className="flex items-center gap-1 text-foreground/55">
            <button type="button" className="h-7 w-7 rounded hover:bg-foreground/[0.05] flex items-center justify-center" aria-label="Attach">
              <Paperclip className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggle}
              disabled={!supported}
              aria-pressed={listening}
              title={
                !supported ? 'Voice input not supported in this browser'
                  : listening ? 'Stop listening' : 'Start voice input'
              }
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              className={[
                'h-7 w-7 rounded flex items-center justify-center transition-colors',
                listening
                  ? 'bg-red-500/15 text-red-500 animate-pulse'
                  : 'hover:bg-foreground/[0.05] disabled:opacity-30 disabled:cursor-not-allowed',
              ].join(' ')}
            >
              <Mic className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="submit"
            disabled={!value.trim() || streaming}
            className="h-7 px-3 rounded-md text-white text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: '#FF6B5A' }}
          >
            <Send className="h-3 w-3" />
            Send
          </button>
        </div>
      </div>
    </form>
  )
}

// ── SpeechRecognition wrapper ──────────────────────────────────────
//
// Browser API gated behind `webkitSpeechRecognition` (Chrome / Safari)
// or `SpeechRecognition` (Firefox-via-flag, Edge). When neither is
// present `supported` is false and the mic button is greyed out.
//
// We resume on a tiny debounce when the engine ends early (e.g.
// silence) so a user can pause between sentences without losing the
// session. Stopping is explicit via the mic toggle.

interface UseSpeechToTextOpts {
  onTranscript: (text: string) => void
  lang?: string
}

function useSpeechToText({ onTranscript, lang = 'en-US' }: UseSpeechToTextOpts) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const recogRef = useRef<any>(null)
  const wantsListenRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const Ctor: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!Ctor) {
      setSupported(false)
      return
    }
    setSupported(true)

    const r = new Ctor()
    r.continuous = true
    r.interimResults = false
    r.lang = lang

    r.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) {
          const text = String(res[0]?.transcript ?? '').trim()
          if (text) onTranscript(text)
        }
      }
    }

    r.onend = () => {
      // Resume if the user hasn't pressed stop — most engines end on
      // silence, which would otherwise cut a real session short.
      if (wantsListenRef.current) {
        try { r.start() } catch { setListening(false); wantsListenRef.current = false }
      } else {
        setListening(false)
      }
    }

    r.onerror = () => {
      setListening(false)
      wantsListenRef.current = false
    }

    recogRef.current = r
    return () => {
      wantsListenRef.current = false
      try { r.stop() } catch { /* ignore */ }
    }
  }, [lang, onTranscript])

  const toggle = () => {
    const r = recogRef.current
    if (!r) return
    if (listening) {
      wantsListenRef.current = false
      try { r.stop() } catch { /* ignore */ }
      setListening(false)
    } else {
      wantsListenRef.current = true
      try {
        r.start()
        setListening(true)
      } catch {
        // Already started or permission denied — surface nothing for now.
        setListening(false)
        wantsListenRef.current = false
      }
    }
  }

  return { supported, listening, toggle }
}
