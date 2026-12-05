import { motion } from 'framer-motion'
import {
  ArrowDown,
  ArrowUp,
  FolderPlus,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playSteelAcousticString, strumChord } from '../audio/chordSynth'
import { AnimatedFretboard } from '../components/chords/AnimatedFretboard'
import { StudioCard, StudioModal } from '../components/ui/StudioPrimitives'
import { CHORD_CATEGORIES, GUITAR_CHORDS } from '../data/chords'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { vaultService } from '../services/vaultService'
import type { ChordCategory } from '../types/melodysync'
import { playChordProgression } from '../utils/chordParser'
import { MOTION_SPRINGS } from '../utils/designTokens'

export function ChordsPage() {
  const { profile, session, isGuest } = useAuth()
  const { showToast } = useToast()
  const { react } = useTunaBuddy()

  const referencePitchHz = profile?.reference_pitch_hz ?? 440

  const [category, setCategory] = useState<ChordCategory>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedName, setSelectedName] = useState(GUITAR_CHORDS[0].name)
  const [vibratingStrings, setVibratingStrings] = useState<number[]>([])

  const [progressionChain, setProgressionChain] = useState<string[]>([
    'G',
    'D',
    'Em',
    'C',
  ])
  const [playingStepIdx, setPlayingStepIdx] = useState<number | null>(null)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [riffTitle, setRiffTitle] = useState('')
  const [savingRiff, setSavingRiff] = useState(false)

  const cancelStrumRef = useRef<(() => void) | null>(null)
  const cancelProgressionRef = useRef<(() => void) | null>(null)

  const filteredChords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return GUITAR_CHORDS.filter((item) => {
      const catMatch = category === 'all' || item.category === category
      const queryMatch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.shortName.toLowerCase().includes(query) ||
        item.notes.toLowerCase().includes(query)
      return catMatch && queryMatch
    })
  }, [category, searchQuery])

  const selectedChord = useMemo(() => {
    return (
      GUITAR_CHORDS.find((c) => c.name === selectedName) ??
      filteredChords[0] ??
      GUITAR_CHORDS[0]
    )
  }, [filteredChords, selectedName])

  // Clean unmount teardown of scheduled strums & chord progressions
  useEffect(() => {
    return () => {
      cancelStrumRef.current?.()
      cancelProgressionRef.current?.()
    }
  }, [])

  const triggerStrum = useCallback(
    async (mode: 'down' | 'up' | 'arpeggio') => {
      cancelStrumRef.current?.()
      setVibratingStrings([])

      const cancelFn = await strumChord(
        selectedChord.frets,
        selectedChord.baseFret,
        {
          direction: mode === 'up' ? 'up' : 'down',
          strumDelayMs: mode === 'arpeggio' ? 145 : 38,
          durationSec: mode === 'arpeggio' ? 1.85 : 1.75,
          referencePitchHz,
          onStringActive: (idx) => {
            if (idx < 0) {
              setVibratingStrings([])
              return
            }
            setVibratingStrings((prev) =>
              prev.includes(idx) ? prev : [...prev, idx],
            )
          },
          onComplete: () => {
            setVibratingStrings([])
          },
        },
      )
      cancelStrumRef.current = cancelFn
    },
    [referencePitchHz, selectedChord.baseFret, selectedChord.frets],
  )

  const handlePluckString = useCallback(
    (_stringIdx: number, frequencyHz: number) => {
      void playSteelAcousticString(frequencyHz, {
        durationSec: 1.8,
        gain: 0.58,
      })
    },
    [],
  )

  const handleSelectChord = useCallback(
    (name: string) => {
      setSelectedName(name)
      const found = GUITAR_CHORDS.find((c) => c.name === name)
      if (!found) return
      cancelStrumRef.current?.()
      void strumChord(found.frets, found.baseFret, {
        direction: 'down',
        strumDelayMs: 36,
        durationSec: 1.55,
        referencePitchHz,
        onStringActive: (idx) => {
          if (idx < 0) setVibratingStrings([])
          else setVibratingStrings((p) => (p.includes(idx) ? p : [...p, idx]))
        },
        onComplete: () => setVibratingStrings([]),
      }).then((fn) => {
        cancelStrumRef.current = fn
      })
    },
    [referencePitchHz],
  )

  const handleTogglePlayProgression = useCallback(() => {
    if (playingStepIdx !== null) {
      cancelProgressionRef.current?.()
      cancelProgressionRef.current = null
      setPlayingStepIdx(null)
      return
    }

    if (progressionChain.length === 0) {
      showToast('Add at least one chord to the progression chain.', 'info')
      return
    }

    const joined = progressionChain.join(' - ')
    const stopFn = playChordProgression(joined, {
      bpm: 96,
      referencePitchHz,
      onChordStep: (idx, label) => {
        setPlayingStepIdx(idx)
        const matched = GUITAR_CHORDS.find(
          (c) => c.shortName.toLowerCase() === label.toLowerCase(),
        )
        if (matched) {
          setSelectedName(matched.name)
        }
      },
      onComplete: () => {
        setPlayingStepIdx(null)
        cancelProgressionRef.current = null
      },
    })
    cancelProgressionRef.current = stopFn
  }, [playingStepIdx, progressionChain, referencePitchHz, showToast])

  const ownerEmail =
    isGuest || !session?.email ? 'guest' : session.email.trim().toLowerCase()

  const handleOpenSaveModal = useCallback(() => {
    if (progressionChain.length === 0) {
      showToast('Add chords to save a progression.', 'info')
      return
    }
    setRiffTitle(`${progressionChain[0]} Acoustic Groove`)
    setSaveModalOpen(true)
  }, [progressionChain, showToast])

  const handleSaveProgression = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const cleanTitle = riffTitle.trim()
      if (!cleanTitle) {
        showToast('Enter a title for this progression.', 'error')
        return
      }
      setSavingRiff(true)
      try {
        await vaultService.createRiff(
          {
            title: cleanTitle,
            tuning: 'Standard E (E-A-D-G-B-E)',
            progression: progressionChain.join(' - '),
            tempoBpm: 96,
            keySignature: `${progressionChain[0] ?? 'C'} Major`,
            notes: 'Created in MelodySync Chord Library',
          },
          ownerEmail,
          isGuest,
        )
        setSaveModalOpen(false)
        showToast('Progression saved to Riff Vault!', 'success')
        react('CHEER', `Saved "${cleanTitle}" to your Riff Vault!`)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to save progression.',
          'error',
        )
      } finally {
        setSavingRiff(false)
      }
    },
    [isGuest, ownerEmail, progressionChain, react, riffTitle, showToast],
  )

  return (
    <div className="space-y-3">
      {/* Compact Header & Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Chord Library
          </h1>
          <span className="rounded-full liquid-glass-pill px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber">
            {filteredChords.length} Voicings
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search C, Em, 7th..."
              aria-label="Search guitar chords"
              className="w-40 sm:w-48 rounded-full liquid-glass-pill pl-8 pr-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-amber"
            />
          </div>

          <div className="flex flex-wrap gap-1 rounded-full liquid-glass-pill p-1">
            {CHORD_CATEGORIES.map((cat) => {
              const active = category === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`relative rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active ? 'text-[#09090B]' : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="chord-category-pill"
                      transition={MOTION_SPRINGS.liquidDock}
                      className="absolute inset-0 rounded-full bg-amber shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{cat.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Zero-Scroll Two-Column Studio Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Voicing Picker + Progression Chain Builder */}
        <div className="lg:col-span-5 flex flex-col gap-3.5">
          <StudioCard className="p-4 space-y-2.5">
            <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">
              Select Voicing
            </span>
            {filteredChords.length === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">
                No matching chord voicings.
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2 max-h-52 overflow-y-auto pr-1">
                {filteredChords.map((item) => {
                  const active = item.name === selectedChord.name
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleSelectChord(item.name)}
                      className={`rounded-2xl px-2 py-2 text-center border transition cursor-pointer ${
                        active
                          ? 'bg-amber/18 border-amber text-text-primary shadow-sm'
                          : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <span className="block font-display text-sm font-bold text-text-primary">
                        {item.shortName}
                      </span>
                      <span className="block truncate text-[9.5px] text-text-muted">
                        {item.difficulty}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </StudioCard>

          {/* Progression Chain Builder */}
          <StudioCard className="p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Progression Chain
                </span>
                <button
                  type="button"
                  onClick={() => setProgressionChain([])}
                  disabled={progressionChain.length === 0}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted hover:text-rose-500 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 min-h-[42px] items-center rounded-2xl bg-surface/60 border border-glass-border p-2">
                {progressionChain.length === 0 ? (
                  <span className="text-xs text-text-muted px-1">
                    Click &quot;Add to Chain&quot; to build a progression
                  </span>
                ) : (
                  progressionChain.map((sym, idx) => {
                    const isPlayingHere = playingStepIdx === idx
                    return (
                      <button
                        key={`${sym}-${idx}`}
                        type="button"
                        onClick={() =>
                          setProgressionChain((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        title="Click to remove"
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-xs font-bold border transition cursor-pointer ${
                          isPlayingHere
                            ? 'bg-amber text-[#09090B] border-amber shadow-md scale-105'
                            : 'liquid-glass-pill text-text-primary hover:border-rose-400/50'
                        }`}
                      >
                        {sym}
                        <X className="h-3 w-3 opacity-65" />
                      </button>
                    )
                  })
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTogglePlayProgression}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition shadow-sm cursor-pointer ${
                  playingStepIdx !== null
                    ? 'bg-rose-500 text-white'
                    : 'bg-text-primary text-canvas hover:brightness-110'
                }`}
              >
                {playingStepIdx !== null ? (
                  <>
                    <Square className="h-3.5 w-3.5" />
                    Stop Chain
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Play Chain
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenSaveModal}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-amber px-4 py-2 text-xs font-bold text-[#09090B] shadow-sm hover:brightness-105 transition cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Save Vault
              </button>
            </div>
          </StudioCard>
        </div>

        {/* Right: Featured Interactive Fretboard Stage */}
        <StudioCard
          elevated
          className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between"
        >
          {/* Voicing Info Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-glass-border">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber/15 border border-amber/35 font-display text-lg font-bold text-amber">
                {selectedChord.shortName}
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-text-primary leading-tight">
                  {selectedChord.name}
                </h2>
                <p className="font-mono text-[11px] text-text-secondary">
                  Notes: <strong className="text-text-primary">{selectedChord.notes}</strong> •{' '}
                  Intervals: <span className="text-amber">{selectedChord.intervals}</span>
                </p>
              </div>
            </div>

            <span className="rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-500">
              {selectedChord.difficulty}
            </span>
          </div>

          {/* Center Fretboard with Tap & Rake Plucking */}
          <div className="my-2 flex justify-center">
            <AnimatedFretboard
              chord={selectedChord}
              vibratingStrings={vibratingStrings}
              referencePitchHz={referencePitchHz}
              onPluckString={handlePluckString}
              compact
            />
          </div>

          {/* Playback & Chain Action Controls */}
          <div className="pt-2 border-t border-glass-border flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void triggerStrum('down')}
              className="inline-flex items-center gap-1.5 rounded-full bg-text-primary px-4 py-2 text-xs font-bold text-canvas shadow-sm hover:brightness-110 active:scale-95 transition cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Down Strum
            </button>

            <button
              type="button"
              onClick={() => void triggerStrum('up')}
              className="inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-4 py-2 text-xs font-bold text-text-primary hover:bg-surface-hover active:scale-95 transition cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5 text-amber" />
              Up Strum
            </button>

            <button
              type="button"
              onClick={() => void triggerStrum('arpeggio')}
              className="inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-4 py-2 text-xs font-bold text-text-primary hover:bg-surface-hover active:scale-95 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              Arpeggio
            </button>

            <button
              type="button"
              onClick={() =>
                setProgressionChain((prev) => [
                  ...prev.slice(0, 11),
                  selectedChord.shortName,
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-amber px-4 py-2 text-xs font-bold text-[#09090B] shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add to Chain
            </button>
          </div>
        </StudioCard>
      </div>

      {/* Save Progression Portal Modal */}
      <StudioModal
        isOpen={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={(e) => void handleSaveProgression(e)} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-primary">
              Save Progression to Vault
            </h2>
            <button
              type="button"
              onClick={() => setSaveModalOpen(false)}
              className="rounded-full p-1.5 liquid-glass-pill text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-2xl bg-amber/10 border border-amber/25 px-3.5 py-2 font-mono text-xs font-bold text-amber">
            {progressionChain.join(' - ')}
          </div>

          <input
            type="text"
            value={riffTitle}
            onChange={(e) => setRiffTitle(e.target.value)}
            maxLength={60}
            autoFocus
            placeholder="Riff title..."
            className="w-full rounded-2xl border border-glass-border bg-surface px-4 py-2.5 text-sm text-text-primary outline-none focus:border-amber"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveModalOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-semibold liquid-glass-pill text-text-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRiff}
              className="rounded-full bg-amber px-4 py-2 text-xs font-bold text-[#09090B] shadow-sm hover:brightness-105 cursor-pointer disabled:opacity-60"
            >
              {savingRiff ? 'Saving...' : 'Save Riff'}
            </button>
          </div>
        </form>
      </StudioModal>
    </div>
  )
}
