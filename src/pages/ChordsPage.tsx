import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Eraser,
  FolderPlus,
  ListMusic,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  computeChordFrequencies,
  playSteelAcousticString,
  strumChord,
} from '../audio/chordSynth'
import { AnimatedFretboard } from '../components/chords/AnimatedFretboard'
import { StudioButton, StudioCard, StudioPill } from '../components/ui/StudioPrimitives'
import { CHORD_CATEGORIES, GUITAR_CHORDS } from '../data/chords'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { TUNING_PRESETS, vaultService } from '../services/vaultService'
import type { ChordCategory, ChordDiagramData } from '../types/melodysync'
import { MOTION_SPRINGS } from '../utils/designTokens'

const CLASSIC_PROGRESSION_SHORTNAMES = ['C', 'G', 'Am', 'F'] as const

export function ChordsPage() {
  const { session, profile, isGuest } = useAuth()
  const { showToast } = useToast()
  const { react } = useTunaBuddy()

  const referencePitchHz = profile?.reference_pitch_hz ?? 440

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<ChordCategory>('all')
  const [selectedChord, setSelectedChord] = useState<ChordDiagramData>(GUITAR_CHORDS[0])
  const [activeStrumString, setActiveStrumString] = useState<number>(-1)

  // Progression Builder State
  const [progression, setProgression] = useState<ChordDiagramData[]>([
    GUITAR_CHORDS[0], // C
    GUITAR_CHORDS[2], // G
    GUITAR_CHORDS[1], // Am
    GUITAR_CHORDS[6], // F
  ])
  const [playingProgIndex, setPlayingProgIndex] = useState<number>(-1)
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false)

  const cancelStrumRef = useRef<(() => void) | null>(null)
  const progTimersRef = useRef<number[]>([])

  const stopAllPlayback = useCallback(() => {
    cancelStrumRef.current?.()
    cancelStrumRef.current = null
    progTimersRef.current.forEach((id) => window.clearTimeout(id))
    progTimersRef.current = []
    setActiveStrumString(-1)
    setPlayingProgIndex(-1)
  }, [])

  useEffect(() => {
    return () => {
      stopAllPlayback()
    }
  }, [stopAllPlayback])

  const filteredChords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return GUITAR_CHORDS.filter((chord) => {
      const matchesCat =
        selectedCategory === 'all'
          ? true
          : selectedCategory === 'barre'
            ? Boolean(chord.isBarre)
            : chord.category === selectedCategory

      const matchesSearch =
        !q ||
        chord.name.toLowerCase().includes(q) ||
        chord.shortName.toLowerCase().includes(q) ||
        chord.notes.toLowerCase().includes(q) ||
        chord.intervals.toLowerCase().includes(q) ||
        chord.difficulty.toLowerCase().includes(q)

      return matchesCat && matchesSearch
    })
  }, [searchQuery, selectedCategory])

  const handlePlayMode = async (
    chord: ChordDiagramData,
    mode: 'down' | 'up' | 'arpeggio',
  ) => {
    stopAllPlayback()
    const direction = mode === 'up' ? 'up' : 'down'
    const strumDelayMs = mode === 'arpeggio' ? 145 : mode === 'up' ? 38 : 42

    react(
      'EXCITED',
      `${mode === 'arpeggio' ? 'Arpeggiating' : mode === 'up' ? 'Up-strumming' : 'Strumming'} ${chord.name} (${chord.notes})!`,
    )

    cancelStrumRef.current = await strumChord(chord.frets, chord.baseFret, {
      direction,
      strumDelayMs,
      durationSec: mode === 'arpeggio' ? 1.85 : 1.55,
      referencePitchHz,
      onStringActive: (idx) => setActiveStrumString(idx),
    })
  }

  const handlePluckString = (stringIndex: number) => {
    const freqs = computeChordFrequencies(
      selectedChord.frets,
      selectedChord.baseFret,
      referencePitchHz,
    )
    const match = freqs.find((item) => item.stringIndex === stringIndex)
    if (!match) return
    setActiveStrumString(stringIndex)
    void playSteelAcousticString(match.frequencyHz, { durationSec: 1.5, gain: 0.4 })
    const timerId = window.setTimeout(() => {
      setActiveStrumString((cur) => (cur === stringIndex ? -1 : cur))
    }, 320)
    progTimersRef.current.push(timerId)
  }

  const handleAddToProgression = (chord: ChordDiagramData) => {
    if (progression.length >= 12) {
      showToast('Progression builder holds up to 12 chords.', 'info')
      return
    }
    setProgression((prev) => [...prev, chord])
    react('HAPPY', `Added ${chord.shortName} to your progression chain!`)
  }

  const handlePlayProgression = () => {
    if (progression.length === 0) return
    if (playingProgIndex >= 0) {
      stopAllPlayback()
      return
    }

    stopAllPlayback()
    const stepMs = 1150

    progression.forEach((chord, idx) => {
      const id = window.setTimeout(() => {
        setPlayingProgIndex(idx)
        setSelectedChord(chord)
        void strumChord(chord.frets, chord.baseFret, {
          direction: 'down',
          strumDelayMs: 42,
          durationSec: 1.45,
          referencePitchHz,
          onStringActive: (sIdx) => setActiveStrumString(sIdx),
        }).then((cancelFn) => {
          cancelStrumRef.current = cancelFn
        })
      }, idx * stepMs)
      progTimersRef.current.push(id)
    })

    const endId = window.setTimeout(() => {
      setPlayingProgIndex(-1)
      setActiveStrumString(-1)
    }, progression.length * stepMs + 300)
    progTimersRef.current.push(endId)
  }

  const progressionString = useMemo(
    () => progression.map((c) => c.shortName).join(' - '),
    [progression],
  )

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[26px] font-bold tracking-[-0.5px] text-text-primary">
            Guitar Chord Library
          </h2>
          <p className="text-xs text-text-secondary">
            Interactive Fretboard, Physics Strings &amp; Progression Builder
          </p>
        </div>

        <StudioPill tone="amber">{GUITAR_CHORDS.length} Studio Voicings</StudioPill>
      </header>

      {/* Search + Category Filter Pills */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              if (e.target.value.trim()) {
                react('FOCUSED', `Searching chords for "${e.target.value.trim()}"...`)
              }
            }}
            placeholder="Search chords, notes, or intervals (e.g. C, Em, 7th, Barre)..."
            className="w-full rounded-[14px] border border-rim bg-surface pl-10 pr-10 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-amber transition-colors"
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
          {CHORD_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id)
                  react('FOCUSED', `Showing ${cat.label} voicings!`)
                }}
                className={`relative shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-cta-text' : 'bg-surface-elevated border border-rim text-text-secondary hover:text-text-primary'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="chordCategoryPill"
                    transition={MOTION_SPRINGS.liquidDock}
                    className="absolute inset-0 rounded-full bg-cta-bg shadow-sm"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Featured Interactive Fretboard Card */}
      <StudioCard className="p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 flex flex-col items-center">
            <AnimatedFretboard
              chord={selectedChord}
              activeStrumString={activeStrumString}
              onPluckString={handlePluckString}
            />
            <p className="mt-1 text-[11px] text-text-muted">
              Click any unmuted string to pluck individual notes
            </p>
          </div>

          <div className="md:col-span-7 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-4xl font-black text-amber">
                    {selectedChord.shortName}
                  </span>
                  <h3 className="text-lg font-bold text-text-primary">
                    {selectedChord.name}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-text-secondary">
                  Notes: <span className="font-semibold text-text-primary">{selectedChord.notes}</span>
                  <span className="mx-2 opacity-40">•</span>
                  Intervals:{' '}
                  <span className="font-mono text-amber">{selectedChord.intervals}</span>
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  {selectedChord.baseFret > 1
                    ? `Position: Fret ${selectedChord.baseFret}`
                    : 'Position: Open Nut'}
                </p>
              </div>

              <StudioPill
                tone={
                  selectedChord.difficulty === 'Beginner'
                    ? 'live'
                    : selectedChord.difficulty === 'Barre'
                      ? 'amber'
                      : 'neutral'
                }
              >
                {selectedChord.difficulty}
              </StudioPill>
            </div>

            {/* Playback Mode Controls */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <StudioButton
                onClick={() => void handlePlayMode(selectedChord, 'down')}
                className="!px-4 !py-2 !text-xs"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                Down Strum
              </StudioButton>

              <StudioButton
                variant="secondary"
                onClick={() => void handlePlayMode(selectedChord, 'up')}
                className="!px-4 !py-2 !text-xs"
              >
                <ArrowUp className="h-3.5 w-3.5 text-amber" />
                Up Strum
              </StudioButton>

              <StudioButton
                variant="secondary"
                onClick={() => void handlePlayMode(selectedChord, 'arpeggio')}
                className="!px-4 !py-2 !text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-live" />
                Arpeggio
              </StudioButton>

              <StudioButton
                variant="amber"
                onClick={() => handleAddToProgression(selectedChord)}
                className="!px-4 !py-2 !text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add to Chain
              </StudioButton>
            </div>
          </div>
        </div>
      </StudioCard>

      {/* Progression Builder / Save to Riff Vault Bar */}
      <StudioCard className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListMusic className="h-4 w-4 text-amber" />
            <h3 className="text-sm font-semibold text-text-primary">
              Progression Builder
            </h3>
            <span className="text-xs text-text-muted">({progression.length} chords)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StudioButton
              variant={playingProgIndex >= 0 ? 'amber' : 'primary'}
              disabled={progression.length === 0}
              onClick={handlePlayProgression}
              className="!px-3.5 !py-1.5 !text-xs"
            >
              {playingProgIndex >= 0 ? (
                <>
                  <Square className="h-3 w-3" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  Preview Chain
                </>
              )}
            </StudioButton>

            <StudioButton
              variant="secondary"
              disabled={progression.length === 0}
              onClick={() => setIsSaveModalOpen(true)}
              className="!px-3.5 !py-1.5 !text-xs"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-amber" />
              Save to Vault
            </StudioButton>

            {progression.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  stopAllPlayback()
                  setProgression([])
                }}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-text-muted hover:text-error cursor-pointer"
              >
                <ClearIcon />
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const loaded = CLASSIC_PROGRESSION_SHORTNAMES.map((s) =>
                    GUITAR_CHORDS.find((c) => c.shortName === s),
                  ).filter((c): c is ChordDiagramData => Boolean(c))
                  setProgression(loaded)
                }}
                className="text-xs font-semibold text-amber hover:underline cursor-pointer"
              >
                Load C - G - Am - F
              </button>
            )}
          </div>
        </div>

        {progression.length === 0 ? (
          <p className="text-xs text-text-muted py-1">
            Tap &ldquo;Add to Chain&rdquo; or click &ldquo;+&rdquo; on any chord below to build a
            progression and save it to your Riff Vault.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {progression.map((chord, idx) => {
              const isPlaying = playingProgIndex === idx
              return (
                <motion.div
                  key={`${chord.shortName}-${idx}`}
                  layout
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: isPlaying ? 1.08 : 1, opacity: 1 }}
                  transition={MOTION_SPRINGS.bouncyTap}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                    isPlaying
                      ? 'bg-amber text-[#1A1000] border-amber shadow-md'
                      : 'studio-card-elevated text-text-primary'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChord(chord)
                      void handlePlayMode(chord, 'down')
                    }}
                    className="cursor-pointer font-mono"
                  >
                    {chord.shortName}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${chord.shortName}`}
                    onClick={() =>
                      setProgression((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                    }
                    className={`opacity-65 hover:opacity-100 cursor-pointer ${
                      isPlaying ? 'text-[#1A1000]' : 'text-text-muted hover:text-error'
                    }`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </motion.div>
              )
            })}
          </div>
        )}
      </StudioCard>

      {/* Chord Voicings Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-text-primary">
            Browse Library ({filteredChords.length})
          </h3>
        </div>

        {filteredChords.length === 0 ? (
          <StudioCard className="p-8 text-center">
            <p className="text-sm font-semibold text-text-primary">No matching chords</p>
            <p className="text-xs text-text-secondary mt-1">
              Try clearing your search or switching category pills.
            </p>
          </StudioCard>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredChords.map((chord) => {
              const isSelected = chord.shortName === selectedChord.shortName
              return (
                <motion.div
                  key={chord.shortName}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.94 }}
                  transition={MOTION_SPRINGS.bouncyTap}
                  className={`relative rounded-2xl border p-3.5 transition-colors cursor-pointer gpu-layer ${
                    isSelected
                      ? 'bg-cta-bg text-cta-text border-amber shadow-lg'
                      : 'studio-card text-text-primary hover:border-amber/45'
                  }`}
                  onClick={() => {
                    setSelectedChord(chord)
                    void handlePlayMode(chord, 'down')
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xl font-black leading-tight">{chord.shortName}</p>
                      <p
                        className={`text-[11px] font-medium mt-0.5 ${
                          isSelected ? 'opacity-80' : 'text-text-secondary'
                        }`}
                      >
                        {chord.name}
                      </p>
                    </div>

                    <button
                      type="button"
                      title={`Add ${chord.shortName} to progression`}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleAddToProgression(chord)
                      }}
                      className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-black/15 text-cta-text hover:bg-black/25'
                          : 'bg-surface-elevated text-amber hover:bg-amber hover:text-[#1A1000]'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[10px]">
                    <span className={isSelected ? 'text-amber font-bold' : 'text-text-muted'}>
                      {chord.difficulty}
                    </span>
                    <span className={`font-mono ${isSelected ? 'opacity-80' : 'text-text-muted'}`}>
                      {chord.notes}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>

      {/* Save Progression to Riff Vault Modal */}
      <AnimatePresence>
        {isSaveModalOpen && session && (
          <SaveProgressionModal
            progression={progressionString}
            ownerEmail={session.email}
            isGuest={isGuest}
            onClose={() => setIsSaveModalOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function ClearIcon() {
  return <Eraser className="h-3 w-3" />
}

function SaveProgressionModal({
  progression,
  ownerEmail,
  isGuest,
  onClose,
}: {
  progression: string
  ownerEmail: string
  isGuest: boolean
  onClose: () => void
}) {
  const { showToast } = useToast()
  const [title, setTitle] = useState('Acoustic Chord Idea')
  const [keySignature, setKeySignature] = useState('C Major')
  const [tempoBpm, setTempoBpm] = useState('100')
  const [notes, setNotes] = useState('Created in Chord Library Progression Builder')
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    setIsSaving(true)
    try {
      const bpmNum = Number.parseInt(tempoBpm, 10)
      await vaultService.createRiff(
        {
          title: title.trim(),
          progression,
          tuning: TUNING_PRESETS[0],
          tempoBpm: Number.isFinite(bpmNum) ? bpmNum : 100,
          keySignature: keySignature.trim() || 'Standard',
          notes: notes.trim() || 'Created in Chord Library',
        },
        ownerEmail,
        isGuest,
      )
      showToast(
        isGuest
          ? `Saved "${title.trim()}" locally in Guest Vault`
          : `Saved "${title.trim()}" to your Cloud Riff Vault!`,
        'success',
      )
      onClose()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save riff', 'error')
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
        onSubmit={handleSave}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={MOTION_SPRINGS.studioCard}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[24px] studio-card p-6 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-4 w-4 text-amber" />
            <h3 className="text-base font-bold text-text-primary">Save Progression to Vault</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-text-muted hover:text-text-primary cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-rim bg-surface-elevated px-3.5 py-2.5 font-mono text-xs font-bold text-amber">
          {progression}
        </div>

        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">Riff Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber"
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
          <label className="block text-xs font-medium text-text-secondary mb-1">Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2 text-sm text-text-primary outline-none focus:border-amber resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <StudioButton variant="secondary" onClick={onClose}>
            Cancel
          </StudioButton>
          <StudioButton type="submit" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save to Riff Vault'}
          </StudioButton>
        </div>
      </motion.form>
    </motion.div>
  )
}
