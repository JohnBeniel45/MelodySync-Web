import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Bookmark,
  ChevronDown,
  Copy,
  Edit3,
  Gauge,
  Loader2,
  Music,
  Play,
  Plus,
  Search,
  SlidersVertical,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { StudioButton, StudioCard, StudioPill } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { TUNING_PRESETS, vaultService } from '../services/vaultService'
import type { RiffIdea } from '../types/melodysync'
import { parseProgressionTokens, playChordProgression } from '../utils/chordParser'
import { MOTION_SPRINGS } from '../utils/designTokens'

type VaultFilterTag = 'all' | 'standard' | 'drop-d' | 'dadgad' | 'minor' | 'major'

const VAULT_FILTERS: Array<{ id: VaultFilterTag; label: string }> = [
  { id: 'all', label: 'All Riffs' },
  { id: 'standard', label: 'Standard E' },
  { id: 'drop-d', label: 'Drop D' },
  { id: 'dadgad', label: 'DADGAD' },
  { id: 'minor', label: 'Minor Keys' },
  { id: 'major', label: 'Major Keys' },
]

export function VaultPage() {
  const { session, profile, isGuest } = useAuth()
  const { showToast } = useToast()
  const { react } = useTunaBuddy()

  const referencePitchHz = profile?.reference_pitch_hz ?? 440

  const [riffs, setRiffs] = useState<RiffIdea[]>([])
  const [loadedVaultKey, setLoadedVaultKey] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<VaultFilterTag>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingRiff, setEditingRiff] = useState<RiffIdea | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [pendingDeleteRiff, setPendingDeleteRiff] = useState<RiffIdea | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Live Strum Riff Playback State
  const [playingRiffId, setPlayingRiffId] = useState<string | null>(null)
  const [playingChordIdx, setPlayingChordIdx] = useState<number>(-1)
  const stopPlayRef = useRef<(() => void) | null>(null)

  const currentVaultKey = session ? `${session.isGuest ? 'guest' : session.email}` : null
  const isLoading = Boolean(currentVaultKey && loadedVaultKey !== currentVaultKey)

  useEffect(() => {
    if (!session || !currentVaultKey) return
    const keyForEffect = currentVaultKey
    const unsubscribe = vaultService.subscribeToRiffs(
      session.email,
      isGuest,
      (nextRiffs) => {
        setRiffs(nextRiffs)
        setLoadedVaultKey(keyForEffect)
      },
      (err) => {
        setLoadedVaultKey(keyForEffect)
        showToast(`Failed to sync vault: ${err.message}`, 'error')
      },
    )
    return unsubscribe
  }, [session, isGuest, currentVaultKey, showToast])

  useEffect(() => {
    return () => {
      stopPlayRef.current?.()
    }
  }, [])

  const filteredRiffs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return riffs.filter((r) => {
      const tuningLower = r.tuning.toLowerCase()
      const keyLower = r.keySignature.toLowerCase()

      const matchesFilter =
        activeFilter === 'all'
          ? true
          : activeFilter === 'standard'
            ? tuningLower.includes('standard')
            : activeFilter === 'drop-d'
              ? tuningLower.includes('drop d')
              : activeFilter === 'dadgad'
                ? tuningLower.includes('dadgad')
                : activeFilter === 'minor'
                  ? keyLower.includes('minor') || /\bm\b/.test(r.keySignature)
                  : keyLower.includes('major')

      const matchesSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.progression.toLowerCase().includes(q) ||
        r.tuning.toLowerCase().includes(q) ||
        r.keySignature.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)

      return matchesFilter && matchesSearch
    })
  }, [riffs, searchQuery, activeFilter])

  const handleStrumRiff = (riff: RiffIdea) => {
    if (playingRiffId === riff.id) {
      stopPlayRef.current?.()
      stopPlayRef.current = null
      setPlayingRiffId(null)
      setPlayingChordIdx(-1)
      return
    }

    stopPlayRef.current?.()
    setPlayingRiffId(riff.id)
    setPlayingChordIdx(0)
    react('EXCITED', `Strumming "${riff.title}" at ${riff.tempoBpm} BPM!`)

    stopPlayRef.current = playChordProgression(riff.progression, {
      bpm: riff.tempoBpm,
      referencePitchHz,
      onChordStep: (idx) => setPlayingChordIdx(idx),
      onComplete: () => {
        setPlayingRiffId(null)
        setPlayingChordIdx(-1)
      },
    })
  }

  const handleCopyProgression = async (progression: string) => {
    try {
      await navigator.clipboard.writeText(progression)
      showToast(`Copied "${progression}" to clipboard`, 'success')
    } catch {
      showToast('Clipboard copy failed', 'error')
    }
  }

  const handleConfirmDelete = async () => {
    if (!session || !pendingDeleteRiff) return
    setIsDeleting(true)
    try {
      if (playingRiffId === pendingDeleteRiff.id) {
        stopPlayRef.current?.()
        setPlayingRiffId(null)
      }
      await vaultService.deleteRiff(pendingDeleteRiff.id, session.email, isGuest)
      showToast(`Deleted "${pendingDeleteRiff.title}"`, 'info')
      setPendingDeleteRiff(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[26px] font-bold tracking-[-0.5px] text-text-primary">
            Musician Riff Vault
          </h2>
          <p className="text-xs text-text-secondary">
            {isGuest
              ? 'Guest mode (saved locally in browser)'
              : `Live cloud vault for ${session?.email}`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <StudioPill tone="amber">{riffs.length} Saved</StudioPill>
          <StudioButton
            onClick={() => {
              setEditingRiff(null)
              setIsModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            New Riff
          </StudioButton>
        </div>
      </header>

      {/* Search + Tag Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search riff ideas, chords, keys, or notes..."
            className="w-full rounded-[14px] border border-rim bg-surface pl-10 pr-9 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-amber transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {VAULT_FILTERS.map((filter) => {
            const active = activeFilter === filter.id
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-cta-text'
                    : 'bg-surface-elevated border border-rim text-text-secondary hover:text-text-primary'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="vaultFilterPill"
                    transition={MOTION_SPRINGS.liquidDock}
                    className="absolute inset-0 rounded-full bg-cta-bg shadow-sm"
                  />
                )}
                <span className="relative z-10">{filter.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Riff List */}
      {isLoading ? (
        <StudioCard className="p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-amber" />
          <p className="text-xs text-text-secondary">Loading your riff vault...</p>
        </StudioCard>
      ) : filteredRiffs.length === 0 ? (
        <StudioCard className="p-12 flex flex-col items-center text-center">
          <Music className="h-11 w-11 text-text-muted mb-3" />
          <p className="text-base font-semibold text-text-primary">
            {riffs.length === 0 ? 'No Saved Riffs Yet' : 'No Matching Riffs'}
          </p>
          <p className="text-xs text-text-secondary mt-1 max-w-xs">
            {riffs.length === 0
              ? 'Click "New Riff" above to log your chord progressions, tunings, and lyrics/notes.'
              : 'Try clearing your search or switching filter pills.'}
          </p>
        </StudioCard>
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {filteredRiffs.map((riff, idx) => {
              const isExpanded = expandedId === riff.id
              const isThisPlaying = playingRiffId === riff.id
              const chordTokens = parseProgressionTokens(riff.progression, referencePitchHz)

              return (
                <motion.div
                  key={riff.id}
                  layout
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{
                    ...MOTION_SPRINGS.studioCard,
                    delay: Math.min(idx * 0.04, 0.24),
                  }}
                >
                  <StudioCard
                    className={`p-4 sm:p-5 transition-shadow ${
                      isThisPlaying ? 'ring-1 ring-amber/50 shadow-[0_0_28px_-10px_rgba(245,158,11,0.35)]' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : riff.id)}
                        className="flex-1 text-left flex items-center gap-2 cursor-pointer min-w-[160px]"
                      >
                        <h3 className="text-base font-semibold text-text-primary">{riff.title}</h3>
                        <ChevronDown
                          className={`h-4 w-4 text-text-muted transition-transform shrink-0 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <StudioButton
                          variant={isThisPlaying ? 'amber' : 'primary'}
                          onClick={() => handleStrumRiff(riff)}
                          className="!px-3.5 !py-1.5 !text-xs"
                        >
                          {isThisPlaying ? (
                            <>
                              <Square className="h-3 w-3" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3" />
                              Strum Riff
                            </>
                          )}
                        </StudioButton>

                        <button
                          type="button"
                          onClick={() => void handleCopyProgression(riff.progression)}
                          title="Copy Progression"
                          className="h-8 w-8 rounded-full studio-card-elevated flex items-center justify-center text-text-primary hover:text-amber cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRiff(riff)
                            setIsModalOpen(true)
                          }}
                          title="Edit Riff"
                          className="h-8 w-8 rounded-full studio-card-elevated flex items-center justify-center text-text-primary hover:text-amber cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteRiff(riff)}
                          title="Delete Riff"
                          className="h-8 w-8 rounded-full bg-error/15 flex items-center justify-center text-error hover:bg-error/25 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progression Chips with Real-Time Active Chord Highlight */}
                    <div className="mt-3 rounded-xl border border-rim bg-surface-elevated px-3 py-2.5 flex flex-wrap items-center gap-1.5">
                      {chordTokens.map((tok, cIdx) => {
                        const active = isThisPlaying && playingChordIdx === cIdx
                        return (
                          <span
                            key={`${tok.label}-${cIdx}`}
                            className={`rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold transition-all ${
                              active
                                ? 'bg-amber text-[#1A1000] scale-105 shadow-sm'
                                : 'bg-surface border border-rim text-amber'
                            }`}
                          >
                            {tok.label}
                          </span>
                        )
                      })}
                      <span className="ml-auto font-mono text-[11px] text-text-muted hidden sm:inline">
                        {riff.progression}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <SlidersVertical className="h-3.5 w-3.5" />
                        {riff.tuning.slice(0, 18)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
                        <Gauge className="h-3.5 w-3.5 text-amber" />
                        {riff.tempoBpm} BPM
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Bookmark className="h-3.5 w-3.5 text-live" />
                        {riff.keySignature}
                      </span>
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 pt-3 border-t border-rim space-y-1.5">
                            <p className="text-xs font-semibold text-amber">
                              Musician Notes &amp; Lyrics
                            </p>
                            <p className="text-sm text-text-primary leading-relaxed whitespace-pre-line">
                              {riff.notes}
                            </p>
                            <p className="text-[11px] text-text-muted pt-1">
                              Logged: {riff.dateCreated}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </StudioCard>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Create / Edit Riff Modal */}
      <AnimatePresence>
        {isModalOpen && session && (
          <RiffEditorModal
            initialRiff={editingRiff}
            ownerEmail={session.email}
            isGuest={isGuest}
            onClose={() => setIsModalOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {pendingDeleteRiff && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !isDeleting && setPendingDeleteRiff(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={MOTION_SPRINGS.studioCard}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[24px] studio-card p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-error/15 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5 text-error" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-text-primary">Delete Riff Idea?</h3>
                  <p className="text-xs text-text-secondary">
                    This permanently removes &ldquo;{pendingDeleteRiff.title}&rdquo;.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <StudioButton
                  variant="secondary"
                  disabled={isDeleting}
                  onClick={() => setPendingDeleteRiff(null)}
                >
                  Cancel
                </StudioButton>
                <StudioButton
                  variant="danger"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                >
                  {isDeleting ? 'Deleting...' : 'Delete Riff'}
                </StudioButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function RiffEditorModal({
  initialRiff,
  ownerEmail,
  isGuest,
  onClose,
}: {
  initialRiff: RiffIdea | null
  ownerEmail: string
  isGuest: boolean
  onClose: () => void
}) {
  const { showToast } = useToast()
  const [title, setTitle] = useState(initialRiff?.title ?? '')
  const [progression, setProgression] = useState(initialRiff?.progression ?? '')
  const [keySignature, setKeySignature] = useState(initialRiff?.keySignature ?? 'E Minor')
  const [tempoBpm, setTempoBpm] = useState(String(initialRiff?.tempoBpm ?? 100))
  const [tuning, setTuning] = useState(initialRiff?.tuning ?? TUNING_PRESETS[0])
  const [notes, setNotes] = useState(initialRiff?.notes ?? '')
  const [errorText, setErrorText] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setErrorText('Title cannot be empty.')
      return
    }
    if (!progression.trim()) {
      setErrorText('Progression cannot be empty.')
      return
    }

    const parsedBpm = Number.parseInt(tempoBpm, 10)
    const safeBpm = Number.isFinite(parsedBpm) ? Math.min(300, Math.max(20, parsedBpm)) : 100

    setIsSaving(true)
    try {
      if (initialRiff) {
        await vaultService.updateRiff(
          initialRiff.id,
          {
            title: title.trim(),
            progression: progression.trim(),
            keySignature: keySignature.trim() || 'Standard',
            tempoBpm: safeBpm,
            tuning,
            notes: notes.trim() || 'No extra notes logged.',
            dateCreated: initialRiff.dateCreated,
          },
          ownerEmail,
          isGuest,
        )
        showToast(`Updated "${title.trim()}"`, 'success')
      } else {
        await vaultService.createRiff(
          {
            title: title.trim(),
            progression: progression.trim(),
            keySignature: keySignature.trim() || 'Standard',
            tempoBpm: safeBpm,
            tuning,
            notes: notes.trim() || 'No extra notes logged.',
          },
          ownerEmail,
          isGuest,
        )
        showToast(
          isGuest ? 'Saved locally in Guest Mode' : `Saved "${title.trim()}" to cloud vault`,
          'success',
        )
      }
      onClose()
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save riff.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.form
        onSubmit={handleSubmit}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={MOTION_SPRINGS.studioCard}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[24px] studio-card p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-text-primary">
            {initialRiff ? 'Edit Riff Idea' : 'New Riff Idea'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-text-muted hover:text-text-primary cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">Riff Title *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              setErrorText(null)
            }}
            placeholder="e.g. Midnight Solitude"
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">
            Chord Progression *
          </label>
          <input
            type="text"
            value={progression}
            onChange={(e) => {
              setProgression(e.target.value)
              setErrorText(null)
            }}
            placeholder="e.g. Am7 - D9 - Gmaj7 - C"
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm font-mono text-text-primary outline-none focus:border-amber"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Key</label>
            <input
              type="text"
              value={keySignature}
              onChange={(e) => setKeySignature(e.target.value)}
              className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">BPM</label>
            <input
              type="number"
              value={tempoBpm}
              onChange={(e) => setTempoBpm(e.target.value)}
              className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">
            Tuning Preset
          </label>
          <select
            value={tuning}
            onChange={(e) => setTuning(e.target.value)}
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber"
          >
            {TUNING_PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">
            Performance Notes / Lyrics
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Capo 2nd fret, fingerpick with delay..."
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber resize-none"
          />
        </div>

        {errorText && <p className="text-xs font-medium text-error">{errorText}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <StudioButton variant="secondary" onClick={onClose}>
            Cancel
          </StudioButton>
          <StudioButton type="submit" disabled={isSaving}>
            {isSaving ? 'Saving...' : initialRiff ? 'Update Riff' : 'Save to Vault'}
          </StudioButton>
        </div>
      </motion.form>
    </motion.div>
  )
}
