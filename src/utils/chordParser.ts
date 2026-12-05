import { playSteelAcousticString, strumChord } from '../audio/chordSynth'
import { scaleFrequencyForA4 } from '../audio/pitchDetector'
import { GUITAR_CHORDS } from '../data/chords'
import type { ChordDiagramData } from '../types/melodysync'

export interface ParsedChordToken {
  label: string
  matchedDiagram: ChordDiagramData | null
  frequenciesHz: number[]
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  FB: 4,
  'E#': 5,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
  CB: 11,
}

function buildSynthesizedChordFrequencies(symbol: string, referencePitchHz = 440): number[] {
  const match = /^([A-G][#b]?)(.*)$/i.exec(symbol.trim())
  if (!match) return [220, 277.18, 329.63].map((f) => scaleFrequencyForA4(f, referencePitchHz))

  const rootKey = match[1].toUpperCase()
  const quality = match[2].toLowerCase()
  const semitone = NOTE_SEMITONES[rootKey] ?? 0

  // Place root comfortably in guitar mid-low register (E2 = 82.41 Hz .. D#3 = 155.56 Hz)
  const midiRoot = 40 + ((semitone - 4 + 12) % 12)
  const isMinor = quality.startsWith('m') && !quality.startsWith('maj')
  const isDim = quality.includes('dim')
  const isSus4 = quality.includes('sus4')
  const isSus2 = quality.includes('sus2')
  const isMaj7 = quality.includes('maj7')
  const hasSeventh = quality.includes('7') || quality.includes('9')
  const hasNinth = quality.includes('9')

  const intervals: number[] = [0]
  if (isSus4) intervals.push(5)
  else if (isSus2) intervals.push(2)
  else if (isMinor || isDim) intervals.push(3)
  else intervals.push(4)

  intervals.push(isDim ? 6 : 7)

  if (isMaj7) intervals.push(11)
  else if (hasSeventh) intervals.push(10)

  if (hasNinth) intervals.push(14)

  // Add octave voicing for warm guitar spread
  intervals.push(12)

  return intervals.map((semi) => {
    const midi = midiRoot + semi
    const baseHz = 440 * Math.pow(2, (midi - 69) / 12)
    return scaleFrequencyForA4(baseHz, referencePitchHz)
  })
}

export function parseProgressionTokens(
  progressionText: string,
  referencePitchHz = 440,
): ParsedChordToken[] {
  const cleaned = progressionText
    .replace(/\(.*?\)/g, ' ')
    .replace(/->|→|—|\|/g, ' ')
    .trim()

  const rawParts = cleaned
    .split(/[\s,]+|(?:\s+-\s+)/)
    .map((part) => part.replace(/^-+|-+$/g, '').trim())
    .filter((part) => /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add|M)?[0-9]*(?:\/[A-G][#b]?)?$/i.test(part))

  // Also split hyphenated progressions like "Am7-D9-Gmaj7-C"
  const expandedParts =
    rawParts.length > 1
      ? rawParts
      : cleaned
          .split(/[-–—\s,]+/)
          .map((p) => p.trim())
          .filter((p) => /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add|M)?[0-9]*$/i.test(p))

  const tokens = expandedParts.length > 0 ? expandedParts : ['C', 'G', 'Am', 'F']

  return tokens.map((label) => {
    const baseSymbol = label.split('/')[0] ?? label
    const matchedDiagram =
      GUITAR_CHORDS.find(
        (c) => c.shortName.toLowerCase() === baseSymbol.toLowerCase(),
      ) ?? null

    return {
      label,
      matchedDiagram,
      frequenciesHz: matchedDiagram
        ? []
        : buildSynthesizedChordFrequencies(baseSymbol, referencePitchHz),
    }
  })
}

/**
 * Sequentially strums a parsed chord progression at the given BPM.
 * Returns a cancellation function that halts pending chords immediately.
 */
export function playChordProgression(
  progressionText: string,
  options: {
    bpm?: number
    referencePitchHz?: number
    onChordStep?: (index: number, label: string) => void
    onComplete?: () => void
  } = {},
): () => void {
  const tokens = parseProgressionTokens(progressionText, options.referencePitchHz ?? 440)
  const bpm = Math.max(40, Math.min(240, options.bpm ?? 100))
  // Two beats per chord, clamped to a pleasant audition pace (750ms – 1600ms)
  const stepMs = Math.max(750, Math.min(1600, Math.round((60_000 / bpm) * 2)))
  const referencePitchHz = options.referencePitchHz ?? 440

  const timers: number[] = []
  let activeStrumCancel: (() => void) | null = null
  let cancelled = false

  tokens.forEach((token, idx) => {
    const id = window.setTimeout(() => {
      if (cancelled) return
      options.onChordStep?.(idx, token.label)

      if (token.matchedDiagram) {
        void strumChord(token.matchedDiagram.frets, token.matchedDiagram.baseFret, {
          direction: 'down',
          strumDelayMs: 40,
          durationSec: Math.max(1.2, stepMs / 1000 + 0.35),
          referencePitchHz,
        }).then((cancelFn) => {
          activeStrumCancel = cancelFn
        })
      } else {
        token.frequenciesHz.forEach((freq, fIdx) => {
          void playSteelAcousticString(freq, {
            durationSec: Math.max(1.2, stepMs / 1000 + 0.35),
            startTimeOffsetSec: fIdx * 0.04,
            gain: 0.24,
          })
        })
      }
    }, idx * stepMs)
    timers.push(id)
  })

  const endId = window.setTimeout(() => {
    if (!cancelled) {
      options.onComplete?.()
    }
  }, tokens.length * stepMs + 280)
  timers.push(endId)

  return () => {
    cancelled = true
    timers.forEach((t) => window.clearTimeout(t))
    activeStrumCancel?.()
    options.onComplete?.()
  }
}

