import {
  Check,
  ChevronDown,
  ExternalLink,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Square,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { InBubbleProgressionPlayer } from '../components/tuna/InBubbleProgressionPlayer'
import { TunaBotBadge } from '../components/tuna/TunaBotBadge'
import { StudioCard, StudioModal } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { buildDefaultMusicianName } from '../services/profileService'
import { TUNA_MODEL_TIERS, tunaAiService } from '../services/tunaAiService'
import { vaultService } from '../services/vaultService'
import type { TunaChatMessage, TunaModelTierId } from '../types/melodysync'

const MODEL_META: Record<
  TunaModelTierId,
  { name: string; status: 'Offline' | 'Online' }
> = {
  low: { name: 'Tuna Instant', status: 'Offline' },
  medium: { name: 'Qwen 3 (4B)', status: 'Online' },
  high: { name: 'Gemma 3 (4B)', status: 'Online' },
}

const QUICK_PROMPTS = [
  'Neo-soul guitar progression in A minor',
  'Dreamy DADGAD riff idea at 92 BPM',
  '10-minute fingerstyle warmup drill',
  'Chord substitutes for C - G - Am - F',
] as const

function renderRichText(text: string) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g)
  return segments.map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={idx} className="font-bold text-text-primary">
          {seg.slice(2, -2)}
        </strong>
      )
    }
    return <span key={idx}>{seg}</span>
  })
}

export function TunaAiPage() {
  const { profile, session, isGuest } = useAuth()
  const { showToast } = useToast()
  const { react } = useTunaBuddy()

  const userName =
    profile?.display_name ||
    buildDefaultMusicianName(session?.email ?? '', isGuest)
  const referencePitchHz = profile?.reference_pitch_hz ?? 440

  const [tier, setTier] = useState<TunaModelTierId>('low')
  const [modelModalOpen, setModelModalOpen] = useState(false)
  const [promptInput, setPromptInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [messages, setMessages] = useState<TunaChatMessage[]>(() => [
    {
      id: 'welcome-tuna',
      isUser: false,
      text: `Hey ${userName}—ask me for any chord progression, strumming pattern, alternate tuning, scale, or practice drill.`,
      moodTag: 'HAPPY',
      links: [],
      suggestions: [...QUICK_PROMPTS.slice(0, 2)],
      saveableRiffTitle: null,
      saveableProgression: 'Am7 - D9 - Gmaj7 - Cmaj7',
    },
  ])

  const scrollEndRef = useRef<HTMLDivElement | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const ownerEmail =
    isGuest || !session?.email ? 'guest' : session.email.trim().toLowerCase()

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, isStreaming])

  // Clean unmount teardown of streaming fetch
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const handleResetChat = useCallback(() => {
    abortControllerRef.current?.abort()
    setIsStreaming(false)
    tunaAiService.resetConversation()
    setMessages([
      {
        id: `reset-${Date.now()}`,
        isUser: false,
        text: `Fresh studio session ready, ${userName}. What should we play next?`,
        moodTag: 'HAPPY',
        links: [],
        suggestions: [...QUICK_PROMPTS.slice(0, 2)],
        saveableRiffTitle: null,
        saveableProgression: null,
      },
    ])
  }, [userName])

  const handleSendPrompt = useCallback(
    async (textOverride?: string) => {
      const clean = (textOverride ?? promptInput).trim()
      if (!clean || isStreaming) return

      setPromptInput('')
      const userMsgId = `u-${Date.now()}`
      const botMsgId = `b-${Date.now() + 1}`

      setMessages((prev) => [
        ...prev,
        {
          id: userMsgId,
          isUser: true,
          text: clean,
          moodTag: 'FOCUSED',
          links: [],
          suggestions: [],
          saveableRiffTitle: null,
          saveableProgression: null,
        },
        {
          id: botMsgId,
          isUser: false,
          text: '',
          moodTag: 'FOCUSED',
          links: [],
          suggestions: [],
          saveableRiffTitle: null,
          saveableProgression: null,
        },
      ])

      const controller = new AbortController()
      abortControllerRef.current = controller
      setIsStreaming(true)

      try {
        const finalReply = await tunaAiService.streamReply(
          clean,
          userName,
          tier,
          (partial) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botMsgId
                  ? {
                      ...m,
                      text: partial.text,
                      moodTag: partial.moodTag,
                      links: partial.links,
                      products: partial.products,
                      suggestions: partial.followUpSuggestions,
                      saveableRiffTitle: partial.saveableRiffTitle,
                      saveableProgression: partial.saveableProgression,
                    }
                  : m,
              ),
            )
          },
          controller.signal,
        )

        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  text: finalReply.text,
                  moodTag: finalReply.moodTag,
                  links: finalReply.links,
                  products: finalReply.products,
                  suggestions: finalReply.followUpSuggestions,
                  saveableRiffTitle: finalReply.saveableRiffTitle,
                  saveableProgression: finalReply.saveableProgression,
                }
              : m,
          ),
        )
        react('HAPPY', 'Got a fresh studio idea ready for you!')
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    text: 'Hit a quick hiccup reaching the AI engine. Tap a quick prompt or retry.',
                    moodTag: 'SAD',
                  }
                : m,
            ),
          )
        }
      } finally {
        setIsStreaming(false)
        abortControllerRef.current = null
      }
    },
    [isStreaming, promptInput, react, tier, userName],
  )

  const handleSaveToVault = useCallback(
    async (title: string | null, progression: string) => {
      try {
        const resolvedTitle = title?.trim() || 'Tuna AI Progression'
        await vaultService.createRiff(
          {
            title: resolvedTitle,
            tuning: 'Standard E (E-A-D-G-B-E)',
            progression,
            tempoBpm: 94,
            keySignature: 'C Major',
            notes: 'Generated in Tuna AI Studio Coach',
          },
          ownerEmail,
          isGuest,
        )
        showToast(`Saved "${resolvedTitle}" to Riff Vault.`, 'success')
        react('EXCITED', `Archived "${resolvedTitle}" into Riff Vault!`)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to save riff.',
          'error',
        )
      }
    },
    [isGuest, ownerEmail, react, showToast],
  )

  const activeModel = MODEL_META[tier]

  return (
    <div className="flex flex-col min-h-[calc(100dvh-11rem)] md:h-[calc(100dvh-2.25rem)] gap-3">
      {/* Compact Header with Model Badge Pill ONLY (no verbose paragraphs) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <TunaBotBadge mood="HAPPY" sizeClass="h-9 w-9" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Tuna AI
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModelModalOpen(true)}
            aria-label="Switch AI Coach model"
            className="inline-flex items-center gap-2 rounded-full liquid-glass-pill px-3.5 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-hover transition cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber" />
            <span>{activeModel.name}</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activeModel.status === 'Offline'
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-sky-500/15 text-sky-500'
              }`}
            >
              {activeModel.status === 'Offline' ? (
                <WifiOff className="h-2.5 w-2.5" />
              ) : (
                <Wifi className="h-2.5 w-2.5" />
              )}
              {activeModel.status}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
          </button>

          <button
            type="button"
            onClick={handleResetChat}
            aria-label="Start fresh AI chat"
            className="inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3 py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Chat
          </button>
        </div>
      </div>

      {/* Scrollable Conversation Stage */}
      <StudioCard className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.isUser
                    ? 'bg-amber text-[#09090B] font-semibold shadow-sm'
                    : 'studio-card-elevated text-text-primary'
                }`}
              >
                {msg.text ? (
                  <p className="whitespace-pre-wrap">{renderRichText(msg.text)}</p>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                    <Sparkles className="h-3.5 w-3.5 animate-pulse text-amber" />
                    Composing...
                  </span>
                )}

                {/* Clickable Amazon / Flipkart / Official Store Buy Buttons */}
                {!msg.isUser && msg.products && msg.products.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-glass-border space-y-2">
                    {msg.products.map((prod) => (
                      <div
                        key={prod.name}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/55 border border-glass-border px-3 py-2"
                      >
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-text-primary">
                          <ShoppingBag className="h-3.5 w-3.5 text-amber" />
                          {prod.name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={prod.amazonUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full liquid-glass-pill px-2.5 py-1 text-[11px] font-semibold text-amber hover:bg-amber/15 transition"
                          >
                            Amazon
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                          <a
                            href={prod.flipkartUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full liquid-glass-pill px-2.5 py-1 text-[11px] font-semibold text-sky-500 hover:bg-sky-500/15 transition"
                          >
                            Flipkart
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                          <a
                            href={prod.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full liquid-glass-pill px-2.5 py-1 text-[11px] font-semibold text-emerald-500 hover:bg-emerald-500/15 transition"
                          >
                            {prod.officialLabel}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Interactive In-Bubble Progression Player, Strumming & Live Fretboard */}
                {!msg.isUser && msg.saveableProgression && (
                  <InBubbleProgressionPlayer
                    progression={msg.saveableProgression}
                    referencePitchHz={referencePitchHz}
                    onSaveToVault={() =>
                      void handleSaveToVault(
                        msg.saveableRiffTitle,
                        msg.saveableProgression!,
                      )
                    }
                  />
                )}

                {/* Quick Follow-Up Suggestions */}
                {!msg.isUser && msg.suggestions.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.suggestions.slice(0, 3).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => void handleSendPrompt(sug)}
                        className="rounded-full liquid-glass-pill px-2.5 py-1 text-[11px] font-medium text-text-secondary hover:text-text-primary transition cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={scrollEndRef} />
        </div>

        {/* Bottom Prompt Chips + Composer */}
        <div className="pt-3 mt-2 border-t border-glass-border space-y-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void handleSendPrompt(chip)}
                disabled={isStreaming}
                className="rounded-full liquid-glass-pill px-2.5 py-1 text-[11px] font-medium text-text-secondary hover:text-text-primary transition cursor-pointer disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSendPrompt()
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask about chords, voicings, tunings, or warmups..."
              className="flex-1 min-w-0 rounded-full border border-glass-border bg-surface px-4 py-2.5 text-base sm:text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-amber"
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={() => {
                  abortControllerRef.current?.abort()
                  setIsStreaming(false)
                }}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm cursor-pointer"
                aria-label="Stop generating"
              >
                <Square className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!promptInput.trim()}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber text-[#09090B] shadow-sm hover:brightness-105 disabled:opacity-45 transition cursor-pointer"
                aria-label="Send prompt"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </form>
        </div>
      </StudioCard>

      {/* Ultra-Clean Model Picker Modal: Model Name + Offline/Online Pill ONLY */}
      <StudioModal
        isOpen={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-primary">
              Select AI Model
            </h2>
            <button
              type="button"
              onClick={() => setModelModalOpen(false)}
              aria-label="Close model picker"
              className="rounded-full p-1.5 liquid-glass-pill text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            {TUNA_MODEL_TIERS.map((item) => {
              const meta = MODEL_META[item.id]
              const selected = tier === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTier(item.id)
                    setModelModalOpen(false)
                  }}
                  className={`w-full flex items-center justify-between rounded-2xl px-4 py-3 border transition cursor-pointer ${
                    selected
                      ? 'bg-amber/15 border-amber text-text-primary shadow-sm'
                      : 'liquid-glass-pill text-text-primary hover:bg-surface-hover'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-sm font-bold">
                      {meta.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        meta.status === 'Offline'
                          ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                          : 'bg-sky-500/15 text-sky-500 border border-sky-500/30'
                      }`}
                    >
                      {meta.status === 'Offline' ? (
                        <WifiOff className="h-2.5 w-2.5" />
                      ) : (
                        <Wifi className="h-2.5 w-2.5" />
                      )}
                      {meta.status}
                    </span>
                  </div>

                  {selected && <Check className="h-4 w-4 text-amber" />}
                </button>
              )
            })}
          </div>
        </div>
      </StudioModal>
    </div>
  )
}
