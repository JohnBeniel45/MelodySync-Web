import { FolderPlus, Play, Square } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ensureAudioContextRunning } from '../../audio/audioContext'
import { playSteelAcousticString, strumChord } from '../../audio/chordSynth'
import { GUITAR_CHORDS } from '../../data/chords'
import {
  STRUMMING_PATTERNS,
  type StrumStrokeType,
  type StrummingPattern,
} from '../../data/strummingPatterns'
import {
  parseProgressionTokens,
  playChordProgressionWithPattern,
} from '../../utils/chordParser'
import { AnimatedFretboard } from '../chords/AnimatedFretboard'

interface InBubbleProgressionPlayerProps {
  progression: string
  referencePitchHz?: number
  onSaveToVault: () => void
}

const COMPACT_PATTERN_LABELS: Record<string, string> = {
  'island-campfire': 'Island Groove',
  'pop-rock-drive': 'Pop / Rock',
  'acoustic-ballad': 'Acoustic Ballad',
  'steady-quarters': 'Steady Downs',
  'percussive-chuck': 'Percussive Chuck',
  'waltz-3-4': '3/4 Waltz',
}

export function InBubbleProgressionPlayer({
  progression,
  referencePitchHz = 440,
  onSaveToVault,
}: InBubbleProgressionPlayerProps) {
  const tokens = useMemo(
    () => parseProgressionTokens(progression, referencePitchHz),
    [progression, referencePitchHz],
  )

  const [selectedPattern, setSelectedPattern] = useState<StrummingPattern>(
    STRUMMING_PATTERNS[1], // Island / Campfire Groove default
  )
  const [selectedChordIdx, setSelectedChordIdx] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [vibratingStrings, setVibratingStrings] = useState<number[]>([])
  const [strumPulseNonce, setStrumPulseNonce] = useState(0)
  const [strumMode, setStrumMode] = useState<
    'down' | 'up' | 'arpeggio' | 'chuck' | null
  >(null)

  const cancelPlaybackRef = useRef<(() => void) | null>(null)
  const cancelSingleStrumRef = useRef<(() => void) | null>(null)

  const stopPlayback = useCallback(() => {
    cancelPlaybackRef.current?.()
    cancelPlaybackRef.current = null
    cancelSingleStrumRef.current?.()
    cancelSingleStrumRef.current = null
    setIsPlaying(false)
    setVibratingStrings([])
  }, [])

  useEffect(() => {
    return () => {
      cancelPlaybackRef.current?.()
      cancelSingleStrumRef.current?.()
    }
  }, [])

  const handleStringActive = useCallback((idx: number) => {
    if (idx < 0) {
      setVibratingStrings([])
      return
    }
    setVibratingStrings((prev) =>
      prev.includes(idx) ? prev : [...prev, idx],
    )
  }, [])

  const handlePatternStep = useCallback(
    (_stepIdx: number, stroke: StrumStrokeType) => {
      if (stroke === 'D') {
        setStrumMode('down')
        setStrumPulseNonce((n) => n + 1)
      } else if (stroke === 'U') {
        setStrumMode('up')
        setStrumPulseNonce((n) => n + 1)
      } else if (stroke === 'X') {
        setStrumMode('chuck')
        setStrumPulseNonce((n) => n + 1)
      }
    },
    [],
  )

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      stopPlayback()
      return
    }

    await ensureAudioContextRunning()
    stopPlayback()
    setIsPlaying(true)

    const stopFn = playChordProgressionWithPattern(progression, selectedPattern, {
      bpm: selectedPattern.bpmDefault,
      referencePitchHz,
      onChordStep: (idx) => {
        setSelectedChordIdx(idx)
      },
      onPatternStep: handlePatternStep,
      onStringActive: handleStringActive,
      onComplete: () => {
        setIsPlaying(false)
        setVibratingStrings([])
        cancelPlaybackRef.current = null
      },
    })
    cancelPlaybackRef.current = stopFn
  }, [
    handlePatternStep,
    handleStringActive,
    isPlaying,
    progression,
    referencePitchHz,
    selectedPattern,
    stopPlayback,
  ])

  const handleTapChordChip = useCallback(
    async (idx: number) => {
      await ensureAudioContextRunning()
      stopPlayback()
      setSelectedChordIdx(idx)

      const tok = tokens[idx]
      if (!tok) return

      setStrumMode('down')
      setStrumPulseNonce((n) => n + 1)

      if (tok.matchedDiagram) {
        cancelSingleStrumRef.current = await strumChord(
          tok.matchedDiagram.frets,
          tok.matchedDiagram.baseFret,
          {
            direction: 'down',
            strumDelayMs: 36,
            durationSec: 1.55,
            referencePitchHz,
            onStringActive: handleStringActive,
            onComplete: () => setVibratingStrings([]),
          },
        )
      } else {
        tok.frequenciesHz.forEach((freq, fIdx) => {
          void playSteelAcousticString(freq, {
            durationSec: 1.45,
            startTimeOffsetSec: fIdx * 0.036,
            gain: 0.34,
          })
        })
      }
    },
    [handleStringActive, referencePitchHz, stopPlayback, tokens],
  )

  const handlePluckString = useCallback(
    (_stringIdx: number, frequencyHz: number) => {
      void playSteelAcousticString(frequencyHz, {
        durationSec: 1.75,
        gain: 0.58,
      })
    },
    [],
  )

  const activeToken = tokens[selectedChordIdx] ?? tokens[0]
  const activeDiagram = activeToken?.matchedDiagram ?? GUITAR_CHORDS[0]

  return (
    <div className="mt-3 pt-3 border-t border-glass-border space-y-2.5">
      {/* Chord Chips + Play/Stop + Save Vault Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {tokens.map((tok, idx) => {
            const active = selectedChordIdx === idx
            return (
              <button
                key={`${tok.label}-${idx}`}
                type="button"
                onClick={() => void handleTapChordChip(idx)}
                className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-amber text-[#09090B] border-amber shadow-sm scale-105'
                    : 'liquid-glass-pill text-text-primary hover:border-amber/50'
                }`}
              >
                {tok.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleTogglePlay()}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm transition cursor-pointer ${
              isPlaying
                ? 'bg-rose-500 text-white'
                : 'bg-text-primary text-canvas hover:brightness-110'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onSaveToVault}
            className="inline-flex items-center gap-1 rounded-full liquid-glass-pill px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-hover transition cursor-pointer"
          >
            <FolderPlus className="h-3 w-3 text-amber" />
            Save Vault
          </button>
        </div>
      </div>

      {/* Strumming Pattern Selector Pills */}
      <div className="flex flex-wrap gap-1">
        {STRUMMING_PATTERNS.map((pat) => {
          const active = pat.id === selectedPattern.id
          return (
            <button
              key={pat.id}
              type="button"
              onClick={() => {
                stopPlayback()
                setSelectedPattern(pat)
              }}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-amber/20 border border-amber text-amber'
                  : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
              }`}
            >
              {COMPACT_PATTERN_LABELS[pat.id] ?? pat.shortLabel}
            </button>
          )
        })}
      </div>

      {/* Embedded Compact Interactive Fretboard */}
      <div className="rounded-2xl bg-surface/50 border border-glass-border p-3 flex flex-col sm:flex-row items-center gap-3">
        <AnimatedFretboard
          chord={activeDiagram}
          vibratingStrings={vibratingStrings}
          strumPulseNonce={strumPulseNonce}
          strumMode={strumMode}
          referencePitchHz={referencePitchHz}
          onPluckString={handlePluckString}
          compact
        />

        <div className="flex-1 text-center sm:text-left space-y-1">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <span className="font-display text-base font-bold text-text-primary">
              {activeDiagram.name}
            </span>
            <span className="rounded-full bg-amber/15 border border-amber/30 px-2 py-0.5 font-mono text-[10px] font-bold text-amber">
              {selectedPattern.shorthand}
            </span>
          </div>
          <p className="font-mono text-[11px] text-text-secondary">
            Notes: <strong className="text-text-primary">{activeDiagram.notes}</strong>
          </p>
          <p className="font-mono text-[11px] text-text-muted">
            Intervals: {activeDiagram.intervals} • {selectedPattern.bpmDefault} BPM
          </p>
        </div>
      </div>
    </div>
  )
}
