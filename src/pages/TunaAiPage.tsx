import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  MessageSquarePlus,
  Play,
  RefreshCw,
  Send,
  Settings2,
  Square,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { StudioButton, StudioCard } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { TUNA_MODEL_TIERS, tunaAiService } from '../services/tunaAiService'
import { TUNING_PRESETS, vaultService } from '../services/vaultService'
import type { TunaChatMessage, TunaModelTierId } from '../types/melodysync'
import { parseProgressionTokens, playChordProgression } from '../utils/chordParser'
import { MOTION_SPRINGS } from '../utils/designTokens'

const DEFAULT_STARTER_PROMPTS = [
  'Build a chord progression in G major',
  'Write a verse & chorus with guitar chords',
  'Design a 15-minute guitar practice routine',
  'Explore DADGAD & Drop D alternate tunings',
] as const

const CHAT_STORAGE_PREFIX = 'melodysync_tuna_chat_'
const TIER_STORAGE_PREFIX = 'melodysync_tuna_tier_'

function buildWelcomeMessage(firstName: string): TunaChatMessage {
  return {
    id: 'welcome',
    isUser: false,
    text: `Welcome back, ${firstName}. How can I help you today with your chords, practice routines, tunings, or songwriting?`,
    moodTag: 'Tuna Studio AI',
    links: [],
    suggestions: [...DEFAULT_STARTER_PROMPTS],
    saveableRiffTitle: null,
    saveableProgression: null,
  }
}

export function TunaAiPage() {
  const { session, profile, isGuest } = useAuth()
  const { showToast } = useToast()

  const accountKey = useMemo(() => {
    if (!session || isGuest) return 'guest'
    return session.email.trim().toLowerCase() || 'guest'
  }, [session, isGuest])

  const firstName = useMemo(() => {
    const raw = profile?.display_name || (isGuest ? 'Musician' : 'Musician')
    return raw.split(' ')[0] || 'Musician'
  }, [profile?.display_name, isGuest])

  const referencePitchHz = profile?.reference_pitch_hz ?? 440

  const [selectedTier, setSelectedTier] = useState<TunaModelTierId>(() => {
    if (typeof window === 'undefined') return 'low'
    const saved = window.localStorage.getItem(`${TIER_STORAGE_PREFIX}${accountKey}`)
    return saved === 'medium' || saved === 'high' ? saved : 'low'
  })

  const [messages, setMessages] = useState<TunaChatMessage[]>(() => {
    if (typeof window === 'undefined') return [buildWelcomeMessage(firstName)]
    try {
      const raw = window.localStorage.getItem(`${CHAT_STORAGE_PREFIX}${accountKey}`)
      if (raw) {
        const parsed = JSON.parse(raw) as TunaChatMessage[]
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // Ignore malformed local cache
    }
    return [buildWelcomeMessage(firstName)]
  })

  const [inputText, setInputText] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null)
  const [errorPrompt, setErrorPrompt] = useState<string | null>(null)
  const [isModelModalOpen, setIsModelModalOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [savedRiffMsgIds, setSavedRiffMsgIds] = useState<Record<string, boolean>>({})

  // Progression Audio State inside AI Replies
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null)
  const [playingChordIdx, setPlayingChordIdx] = useState<number>(-1)

  const abortRef = useRef<AbortController | null>(null)
  const stopProgRef = useRef<(() => void) | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const listEndRef = useRef<HTMLDivElement | null>(null)

  const isBusy = isThinking || streamingMsgId !== null
  const showCenterpiece = messages.length === 1 && !messages[0].isUser && !isBusy

  const activeSuggestions = useMemo(() => {
    if (isBusy) return []
    const lastAi = [...messages].reverse().find((m) => !m.isUser)
    return lastAi?.suggestions.length ? lastAi.suggestions : [...DEFAULT_STARTER_PROMPTS]
  }, [messages, isBusy])

  const activeTierMeta = useMemo(
    () => TUNA_MODEL_TIERS.find((t) => t.id === selectedTier) ?? TUNA_MODEL_TIERS[0],
    [selectedTier],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(
      `${CHAT_STORAGE_PREFIX}${accountKey}`,
      JSON.stringify(messages.slice(-60)),
    )
  }, [messages, accountKey])

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isThinking])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      stopProgRef.current?.()
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsThinking(false)
    setStreamingMsgId(null)
  }, [])

  const handleResetChat = () => {
    stopStreaming()
    stopProgRef.current?.()
    tunaAiService.resetConversation()
    setErrorPrompt(null)
    setMessages([buildWelcomeMessage(firstName)])
  }

  const sendMessage = async (rawQuery: string) => {
    const trimmed = rawQuery.trim()
    if (!trimmed || isBusy) return

    setErrorPrompt(null)
    setInputText('')

    const userMsg: TunaChatMessage = {
      id: `user-${Date.now()}`,
      isUser: true,
      text: trimmed,
      moodTag: '',
      links: [],
      suggestions: [],
      saveableRiffTitle: null,
      saveableProgression: null,
    }
    setMessages((prev) => [...prev, userMsg])
    setIsThinking(true)

    const controller = new AbortController()
    abortRef.current = controller
    const assistantId = `ai-${Date.now()}`

    try {
      await new Promise<void>((r) => window.setTimeout(r, 260))
      if (controller.signal.aborted) return

      let created = false
      await tunaAiService.streamReply(
        trimmed,
        firstName,
        selectedTier,
        (partial) => {
          if (!created) {
            created = true
            setIsThinking(false)
            setStreamingMsgId(assistantId)
            setMessages((prev) => [
              ...prev,
              {
                id: assistantId,
                isUser: false,
                text: partial.text,
                moodTag: partial.moodTag,
                links: partial.links,
                suggestions: partial.followUpSuggestions,
                saveableRiffTitle: partial.saveableRiffTitle,
                saveableProgression: partial.saveableProgression,
              },
            ])
          } else {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      text: partial.text,
                      moodTag: partial.moodTag,
                      links: partial.links,
                      suggestions: partial.followUpSuggestions,
                      saveableRiffTitle: partial.saveableRiffTitle,
                      saveableProgression: partial.saveableProgression,
                    }
                  : m,
              ),
            )
          }
        },
        controller.signal,
      )
    } catch (err) {
      if ((err as { name?: string }).name !== 'AbortError') {
        setErrorPrompt(trimmed)
        showToast('Tuna encountered a hiccup—tap Retry to send again.', 'error')
      }
    } finally {
      setIsThinking(false)
      setStreamingMsgId(null)
      if (abortRef.current === controller) {
        abortRef.current = null
      }
    }
  }

  const handlePlayProgression = (msgId: string, progression: string) => {
    if (playingMsgId === msgId) {
      stopProgRef.current?.()
      stopProgRef.current = null
      setPlayingMsgId(null)
      setPlayingChordIdx(-1)
      return
    }

    stopProgRef.current?.()
    setPlayingMsgId(msgId)
    setPlayingChordIdx(0)
    stopProgRef.current = playChordProgression(progression, {
      bpm: 100,
      referencePitchHz,
      onChordStep: (idx) => setPlayingChordIdx(idx),
      onComplete: () => {
        setPlayingMsgId(null)
        setPlayingChordIdx(-1)
      },
    })
  }

  const handleSaveProgression = async (
    msgId: string,
    title: string,
    progression: string,
  ) => {
    if (!session) return
    try {
      await vaultService.createRiff(
        {
          title,
          progression,
          tuning: TUNING_PRESETS[0],
          tempoBpm: 100,
          keySignature: title.split(' ')[0] || 'Standard',
          notes: 'Saved from Tuna AI Coach',
        },
        session.email,
        isGuest,
      )
      setSavedRiffMsgIds((prev) => ({ ...prev, [msgId]: true }))
      showToast(
        isGuest
          ? `Saved "${title}" locally in Guest Vault`
          : `Saved "${title}" to your Cloud Riff Vault!`,
        'success',
      )
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save riff', 'error')
    }
  }

  const handleCopy = async (msg: TunaChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text.replace(/\*\*/g, ''))
      setCopiedId(msg.id)
      showToast('Copied to clipboard', 'success')
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((cur) => (cur === msg.id ? null : cur))
      }, 1600)
    } catch {
      showToast('Clipboard copy failed', 'error')
    }
  }

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendMessage(inputText)
  }

  const handleInputKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void sendMessage(inputText)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-11.5rem)] md:h-[calc(100vh-5rem)] max-h-[860px] space-y-3">
      {/* Top Studio Header Bar */}
      <StudioCard className="px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <motion.div
            animate={isBusy ? { y: [-2.5, 2.5, -2.5] } : { y: 0 }}
            transition={{ duration: 1.1, repeat: isBusy ? Infinity : 0, ease: 'easeInOut' }}
            className="h-10 w-10 rounded-full studio-card-elevated border border-amber/45 flex items-center justify-center shrink-0"
          >
            <img src="/tuna_bot.png" alt="Tuna AI" className="h-7 w-7 object-contain" />
          </motion.div>

          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-text-primary leading-tight">
              Tuna AI
            </h2>
            <button
              type="button"
              onClick={() => setIsModelModalOpen(true)}
              className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isBusy ? 'bg-amber animate-pulse' : 'bg-live'
                }`}
              />
              <span className="truncate">
                {isThinking
                  ? 'Thinking...'
                  : streamingMsgId
                    ? 'Generating...'
                    : `${activeTierMeta.title} • ${activeTierMeta.tierBadge.split('•')[0].trim()}`}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsModelModalOpen(true)}
            title="AI Engine Settings"
            className="h-8 w-8 rounded-full studio-card-elevated flex items-center justify-center text-text-secondary hover:text-amber cursor-pointer"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <StudioButton
            onClick={handleResetChat}
            className="!px-3.5 !py-1.5 !text-xs"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>New</span>
          </StudioButton>
        </div>
      </StudioCard>

      {/* Main Conversation Stage */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-4">
        {showCenterpiece ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={MOTION_SPRINGS.studioCard}
            className="h-full flex items-center justify-center py-4"
          >
            <StudioCard className="w-full max-w-xl p-6 sm:p-8 flex flex-col items-center text-center">
              <div className="relative h-28 w-28 flex items-center justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 5.2, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full"
                  style={{
                    background:
                      'conic-gradient(from 0deg, #F59E0B, rgba(245,158,11,0.12) 45%, transparent 75%, #F59E0B)',
                    maskImage: 'radial-gradient(circle, transparent 62%, black 64%)',
                    WebkitMaskImage: 'radial-gradient(circle, transparent 62%, black 64%)',
                  }}
                />
                <motion.div
                  animate={{ y: [-4, 4, -4] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-20 w-20 rounded-full studio-card-elevated border border-rim flex items-center justify-center p-2.5"
                >
                  <img
                    src="/tuna_bot.png"
                    alt="Tuna AI"
                    className="h-full w-full object-contain"
                  />
                </motion.div>
              </div>

              <p className="mt-4 text-xs font-medium text-text-secondary">
                Hello {firstName}
              </p>
              <h3 className="mt-1 text-xl font-bold tracking-tight text-text-primary">
                How can I help you today?
              </h3>

              <div className="mt-5 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEFAULT_STARTER_PROMPTS.map((promptText) => (
                  <motion.button
                    key={promptText}
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.95 }}
                    transition={MOTION_SPRINGS.bouncyTap}
                    onClick={() => void sendMessage(promptText)}
                    className="rounded-2xl studio-card-elevated px-4 py-3 text-left text-xs font-medium text-text-primary hover:border-amber/50 transition-colors cursor-pointer"
                  >
                    {promptText}
                  </motion.button>
                ))}
              </div>
            </StudioCard>
          </motion.div>
        ) : (
          <div className="space-y-3.5 pb-2">
            <AnimatePresence initial={false}>
              {messages.map((msg) =>
                msg.isUser ? (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 12, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={MOTION_SPRINGS.studioCard}
                    className="flex justify-end"
                  >
                    <div className="max-w-[82%] sm:max-w-md rounded-[20px] rounded-br-[6px] studio-card-elevated px-4 py-2.5 text-sm font-medium text-text-primary">
                      {msg.text}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={MOTION_SPRINGS.studioCard}
                  >
                    <StudioCard className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-full studio-card-elevated border border-rim flex items-center justify-center">
                            <img
                              src="/tuna_bot.png"
                              alt="Tuna"
                              className="h-5 w-5 object-contain"
                            />
                          </div>
                          <span className="text-xs font-bold text-text-primary">Tuna</span>
                          {msg.moodTag && (
                            <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-[10.5px] font-semibold text-amber">
                              {msg.moodTag}
                            </span>
                          )}
                        </div>

                        {streamingMsgId !== msg.id && msg.text && (
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg)}
                            title="Copy response"
                            className="text-text-muted hover:text-text-primary cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="h-4 w-4 text-live" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>

                      <p className="text-sm leading-relaxed text-text-primary whitespace-pre-line">
                        {msg.text}
                      </p>

                      {/* Playable & Saveable Chord Progression Card inside AI Reply */}
                      {streamingMsgId !== msg.id &&
                        msg.saveableProgression && (
                          <div className="rounded-2xl studio-card-elevated p-3.5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                  {msg.saveableRiffTitle ?? 'Chord Progression'}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  {parseProgressionTokens(
                                    msg.saveableProgression,
                                    referencePitchHz,
                                  ).map((tok, idx) => {
                                    const active =
                                      playingMsgId === msg.id && playingChordIdx === idx
                                    return (
                                      <span
                                        key={`${tok.label}-${idx}`}
                                        className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                                          active
                                            ? 'bg-amber text-[#1A1000] shadow-md scale-105'
                                            : 'bg-surface border border-rim text-amber'
                                        }`}
                                      >
                                        {tok.label}
                                      </span>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <StudioButton
                                variant={playingMsgId === msg.id ? 'amber' : 'primary'}
                                onClick={() =>
                                  handlePlayProgression(msg.id, msg.saveableProgression!)
                                }
                                className="!px-3.5 !py-1.5 !text-xs"
                              >
                                {playingMsgId === msg.id ? (
                                  <>
                                    <Square className="h-3 w-3" />
                                    Stop
                                  </>
                                ) : (
                                  <>
                                    <Play className="h-3 w-3" />
                                    Play Progression
                                  </>
                                )}
                              </StudioButton>

                              {msg.saveableRiffTitle && (
                                <StudioButton
                                  variant="secondary"
                                  disabled={Boolean(savedRiffMsgIds[msg.id])}
                                  onClick={() =>
                                    void handleSaveProgression(
                                      msg.id,
                                      msg.saveableRiffTitle!,
                                      msg.saveableProgression!,
                                    )
                                  }
                                  className="!px-3.5 !py-1.5 !text-xs"
                                >
                                  {savedRiffMsgIds[msg.id] ? (
                                    <>
                                      <BookmarkCheck className="h-3.5 w-3.5 text-live" />
                                      Saved to Vault
                                    </>
                                  ) : (
                                    <>
                                      <BookmarkPlus className="h-3.5 w-3.5 text-amber" />
                                      Save to Riff Vault
                                    </>
                                  )}
                                </StudioButton>
                              )}
                            </div>
                          </div>
                        )}

                      {/* Store / Official Gear Links */}
                      {msg.links.length > 0 && streamingMsgId !== msg.id && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.links.map((link) => (
                            <a
                              key={link.label}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-cta-bg text-cta-text px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 transition-opacity"
                            >
                              <span>{link.label}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ))}
                        </div>
                      )}
                    </StudioCard>
                  </motion.div>
                ),
              )}
            </AnimatePresence>

            {/* Thinking Orb Indicator */}
            {isThinking && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="inline-flex items-center gap-3 rounded-full studio-card px-4 py-2.5"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
                  className="h-5 w-5 rounded-full border-2 border-amber border-t-transparent"
                />
                <span className="text-xs font-medium text-text-secondary">
                  Tuna is composing...
                </span>
              </motion.div>
            )}

            {/* Error Retry Banner */}
            {errorPrompt && (
              <div className="rounded-2xl bg-error/10 border border-error/35 px-4 py-3 flex items-center justify-between gap-3 text-xs text-error">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Failed to generate reply for &ldquo;{errorPrompt}&rdquo;.</span>
                </div>
                <StudioButton
                  variant="danger"
                  onClick={() => void sendMessage(errorPrompt)}
                  className="!px-3 !py-1.5 !text-xs"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </StudioButton>
              </div>
            )}

            <div ref={listEndRef} />
          </div>
        )}
      </div>

      {/* Follow-Up Suggestion Chips */}
      {!showCenterpiece && activeSuggestions.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
          {activeSuggestions.map((sugg) => (
            <button
              key={sugg}
              type="button"
              onClick={() => void sendMessage(sugg)}
              className="shrink-0 rounded-full studio-card-elevated px-3.5 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary hover:border-amber/50 transition-colors cursor-pointer"
            >
              {sugg}
            </button>
          ))}
        </div>
      )}

      {/* Pill Studio Input Bar */}
      <form
        onSubmit={handleFormSubmit}
        className="shrink-0 flex items-end gap-2 rounded-[26px] studio-card px-4 py-2 shadow-xl"
      >
        <textarea
          rows={1}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="Ask Tuna about chords, scales, tunings, practice or gear..."
          className="flex-1 max-h-28 bg-transparent py-2 text-sm text-text-primary placeholder:text-text-muted outline-none resize-none"
        />

        {isBusy ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={stopStreaming}
            aria-label="Stop generation"
            className="h-10 w-10 rounded-full bg-error/20 text-error flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Square className="h-4 w-4 fill-current" />
          </motion.button>
        ) : (
          <motion.button
            type="submit"
            disabled={!inputText.trim()}
            whileTap={{ scale: 0.88 }}
            transition={MOTION_SPRINGS.bouncyTap}
            aria-label="Send message"
            className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
              inputText.trim()
                ? 'bg-cta-bg text-cta-text'
                : 'bg-surface-elevated text-text-muted'
            }`}
          >
            <Send className="h-4 w-4" />
          </motion.button>
        )}
      </form>

      {/* AI Engine & Optional Local/BYO Endpoint Modal */}
      <AnimatePresence>
        {isModelModalOpen && (
          <ModelPickerModal
            currentTier={selectedTier}
            onSelectTier={(tier) => {
              setSelectedTier(tier)
              window.localStorage.setItem(`${TIER_STORAGE_PREFIX}${accountKey}`, tier)
            }}
            onClose={() => setIsModelModalOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function ModelPickerModal({
  currentTier,
  onSelectTier,
  onClose,
}: {
  currentTier: TunaModelTierId
  onSelectTier: (tier: TunaModelTierId) => void
  onClose: () => void
}) {
  const { showToast } = useToast()
  const initial = tunaAiService.getConfiguredEndpoints()
  const [ollamaUrl, setOllamaUrl] = useState(initial.ollamaUrl)
  const [geminiKey, setGeminiKey] = useState('')

  const handleSaveEndpoints = () => {
    tunaAiService.saveCustomEndpoints(ollamaUrl, geminiKey)
    showToast('AI engine preferences saved locally in browser.', 'success')
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={MOTION_SPRINGS.studioCard}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[26px] studio-card p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-text-primary">Select AI Engine</h3>
            <p className="text-xs text-text-secondary">
              Built-in instant studio engine or your own local/cloud endpoint
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-text-muted hover:text-text-primary cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {TUNA_MODEL_TIERS.map((tier) => {
            const selected = tier.id === currentTier
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => onSelectTier(tier.id)}
                className={`w-full text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-amber/10 border-amber'
                    : 'studio-card-elevated hover:border-amber/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-text-primary">{tier.title}</span>
                    <span className="rounded-md bg-surface px-2 py-0.5 text-[10px] font-semibold text-amber">
                      {tier.tierBadge}
                    </span>
                  </div>
                  {selected && <CheckCircle2 className="h-4 w-4 text-amber shrink-0" />}
                </div>
                <p className="text-[11px] font-medium text-live mt-1">{tier.connectivityBadge}</p>
                <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                  {tier.description}
                </p>
              </button>
            )
          })}
        </div>

        <div className="pt-3 border-t border-rim space-y-2.5">
          <p className="text-xs font-semibold text-text-primary">
            Optional Local Ollama / Personal API Key (Stored Locally Only)
          </p>
          <input
            type="url"
            value={ollamaUrl}
            onChange={(e) => setOllamaUrl(e.target.value)}
            placeholder="http://localhost:11434/v1"
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-xs text-text-primary outline-none focus:border-amber"
          />
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder={
              initial.hasGeminiKey
                ? 'Gemini API key saved locally (leave blank to keep)'
                : 'Optional personal Gemini API key'
            }
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-xs text-text-primary outline-none focus:border-amber"
          />
          <div className="flex justify-end gap-2 pt-1">
            <StudioButton variant="secondary" onClick={onClose}>
              Done
            </StudioButton>
            <StudioButton onClick={handleSaveEndpoints}>Save Config</StudioButton>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
