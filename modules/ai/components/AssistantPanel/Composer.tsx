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

  const canSend = !!value.trim() && !streaming

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit() }}
      className="bg-background p-2.5"
    >
      {/* Composer surface — modern minimal.
       *
       * Earlier iteration had a multi-colour Aurora gradient ring
       * (coral → yellow → teal → indigo) that fired on focus via a
       * masked ::before layer. It looked branded but the indigo end
       * read as a "purple border" against most chat surfaces and
       * fought the message content above. This version drops the
       * gradient for a single neutral border that strengthens on
       * focus, plus a soft elevation shadow — same affordance, none
       * of the chromatic noise. */}
      <div
        className={[
          'group relative rounded-2xl bg-foreground/[0.02]',
          'border border-foreground/10',
          'transition-[border-color,box-shadow,background-color] duration-200',
          'focus-within:bg-background',
          'focus-within:border-foreground/25',
          'focus-within:shadow-[0_8px_24px_-14px_rgba(0,0,0,0.18)]',
        ].join(' ')}
      >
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
          // `focus-visible:shadow-none` is load-bearing: the host's
          // global styles attach a 4px `--ring` (purple) box-shadow to
          // every `:focus-visible` element for accessibility. That's
          // the right call on buttons/links, but on the textarea it
          // fights the container's `focus-within:border-foreground/25`
          // — the user sees a purple ring inside the composer's
          // neutral border. We let the container own the focus signal
          // and silence the textarea's own ring. Specificity of the
          // Tailwind utility (0,2,0) beats the global `:focus-visible`
          // rule (0,1,0).
          className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1 text-[13px] leading-relaxed placeholder:text-foreground/40 focus:outline-none focus-visible:shadow-none disabled:opacity-60"
        />
        <div className="flex items-center justify-between px-1.5 pb-1.5">
          <div className="flex items-center gap-0.5 text-foreground/55">
            <button
              type="button"
              aria-label="Attach"
              title="Attach file"
              className="h-7 w-7 rounded-md hover:bg-foreground/[0.06] hover:text-foreground flex items-center justify-center transition-colors"
            >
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
                'h-7 w-7 rounded-md flex items-center justify-center transition-colors',
                listening
                  ? 'bg-red-500/15 text-red-500 animate-pulse'
                  : 'hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed',
              ].join(' ')}
            >
              <Mic className="h-3.5 w-3.5" />
            </button>
          </div>
          {/* Send — circular, brand copper. Disabled state collapses
              to a neutral surface so the gradient doesn't compete
              with the textarea content while empty. */}
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send"
            className={[
              'h-7 w-7 rounded-full flex items-center justify-center transition-all',
              canSend
                ? 'text-white shadow-sm hover:brightness-110 active:scale-95'
                : 'bg-foreground/10 text-foreground/30 cursor-not-allowed',
            ].join(' ')}
            style={
              canSend
                ? {
                    background:
                      'linear-gradient(135deg, #D97757 0%, #C26B7A 55%, #9F6BC9 100%)',
                  }
                : undefined
            }
          >
            <Send className="h-3.5 w-3.5" />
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
