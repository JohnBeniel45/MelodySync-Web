import {
  ensureAudioContextRunning,
  getMasterOutputNode,
  getSharedNoiseBuffer,
} from './audioContext'
import { scaleFrequencyForA4 } from './pitchDetector'

/** Standard E2–E4 open string frequencies at A4 = 440 Hz */
export const OPEN_STRING_FREQUENCIES = [82.41, 110.0, 146.83, 196.0, 246.94, 329.63] as const

export interface AcousticStringOptions {
  durationSec?: number
  startTimeOffsetSec?: number
  gain?: number
}

export interface StrumChordOptions {
  direction?: 'down' | 'up'
  strumDelayMs?: number
  durationSec?: number
  referencePitchHz?: number
  onStringActive?: (stringIndex: number) => void
  onComplete?: () => void
}

/**
 * Computes the sounding Hz for each unmuted string in a chord voicing.
 * Matches Android ChordsScreen.kt: effectiveFret = fret === 0 ? 0 : (baseFret - 1 + fret).
 */
export function computeChordFrequencies(
  frets: number[],
  baseFret = 1,
  referencePitchHz = 440,
): Array<{ stringIndex: number; frequencyHz: number }> {
  const result: Array<{ stringIndex: number; frequencyHz: number }> = []
  for (let stringIdx = 0; stringIdx < 6; stringIdx++) {
    const fretVal = frets[stringIdx] ?? -1
    if (fretVal === -1) continue
    const baseFreq = scaleFrequencyForA4(
      OPEN_STRING_FREQUENCIES[stringIdx],
      referencePitchHz,
    )
    const effectiveFret = fretVal === 0 ? 0 : baseFret - 1 + fretVal
    const frequencyHz = baseFreq * Math.pow(2, effectiveFret / 12)
    result.push({ stringIndex: stringIdx, frequencyHz })
  }
  return result
}

/**
 * Synthesizes a warm steel acoustic string pluck using layered detuned
 * Triangle + Sawtooth oscillators through a dynamic low-pass body filter
 * and filtered pick transient, routed into the master DynamicsCompressorNode.
 */
export async function playSteelAcousticString(
  frequencyHz: number,
  options: AcousticStringOptions = {},
): Promise<void> {
  if (frequencyHz <= 0) return

  const ctx = await ensureAudioContextRunning()
  const masterBus = getMasterOutputNode(ctx)

  const durationSec = options.durationSec ?? 1.55
  const startTime = ctx.currentTime + (options.startTimeOffsetSec ?? 0)
  const stopTime = startTime + durationSec
  const bodyBoost = frequencyHz < 180 ? 1.25 : 1.05
  const baseGain = (options.gain ?? 0.34) * bodyBoost

  // Master voice amplitude envelope (3ms attack -> natural acoustic string decay)
  const voiceGain = ctx.createGain()
  voiceGain.gain.setValueAtTime(0.0001, startTime)
  voiceGain.gain.linearRampToValueAtTime(baseGain, startTime + 0.004)
  voiceGain.gain.exponentialRampToValueAtTime(baseGain * 0.48, startTime + 0.32)
  voiceGain.gain.exponentialRampToValueAtTime(0.0008, stopTime)

  // Dynamic low-pass string brightness envelope (bright pick attack -> warm wood sustain)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.setValueAtTime(1.4, startTime)
  const initialCutoff = Math.min(11500, Math.max(1400, frequencyHz * 8.5))
  const sustainCutoff = Math.min(3400, Math.max(420, frequencyHz * 2.2))
  filter.frequency.setValueAtTime(initialCutoff, startTime)
  filter.frequency.exponentialRampToValueAtTime(sustainCutoff, startTime + 0.42)

  // Slight ±1.8 cents dual-detune chorus matching Android synthesis
  const detuneRatio = Math.pow(2, 1.8 / 1200)

  const oscLow = ctx.createOscillator()
  oscLow.type = 'triangle'
  oscLow.frequency.setValueAtTime(frequencyHz / detuneRatio, startTime)

  const oscHigh = ctx.createOscillator()
  oscHigh.type = 'triangle'
  oscHigh.frequency.setValueAtTime(frequencyHz * detuneRatio, startTime)

  // Warm sawtooth harmonic layer for steel overtone bite
  const oscSaw = ctx.createOscillator()
  oscSaw.type = 'sawtooth'
  oscSaw.frequency.setValueAtTime(frequencyHz, startTime)

  const sawGain = ctx.createGain()
  sawGain.gain.setValueAtTime(0.24, startTime)
  sawGain.gain.exponentialRampToValueAtTime(0.04, startTime + 0.45)

  // Octave shimmer harmonic (H2)
  const oscHarmonic2 = ctx.createOscillator()
  oscHarmonic2.type = 'sine'
  oscHarmonic2.frequency.setValueAtTime(frequencyHz * 2, startTime)

  const h2Gain = ctx.createGain()
  h2Gain.gain.setValueAtTime(0.22 * bodyBoost, startTime)
  h2Gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec * 0.65)

  // Filtered plectrum / pick transient
  const noiseSource = ctx.createBufferSource()
  noiseSource.buffer = getSharedNoiseBuffer(ctx)

  const pickFilter = ctx.createBiquadFilter()
  pickFilter.type = 'bandpass'
  pickFilter.frequency.setValueAtTime(Math.min(4800, Math.max(1800, frequencyHz * 6)), startTime)
  pickFilter.Q.setValueAtTime(1.2, startTime)

  const pickGain = ctx.createGain()
  pickGain.gain.setValueAtTime(0.0001, startTime)
  pickGain.gain.linearRampToValueAtTime(0.22, startTime + 0.0015)
  pickGain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.022)

  oscLow.connect(filter)
  oscHigh.connect(filter)
  oscSaw.connect(sawGain)
  sawGain.connect(filter)
  oscHarmonic2.connect(h2Gain)
  h2Gain.connect(filter)

  noiseSource.connect(pickFilter)
  pickFilter.connect(pickGain)
  pickGain.connect(voiceGain)

  filter.connect(voiceGain)
  voiceGain.connect(masterBus)

  oscLow.start(startTime)
  oscHigh.start(startTime)
  oscSaw.start(startTime)
  oscHarmonic2.start(startTime)
  noiseSource.start(startTime)

  oscLow.stop(stopTime + 0.02)
  oscHigh.stop(stopTime + 0.02)
  oscSaw.stop(stopTime + 0.02)
  oscHarmonic2.stop(stopTime + 0.02)
  noiseSource.stop(startTime + 0.04)

  oscLow.onended = () => {
    voiceGain.disconnect()
    filter.disconnect()
  }
}

export async function playGuitarStringTone(
  frequencyHz: number,
  durationSec = 1.65,
): Promise<void> {
  return playSteelAcousticString(frequencyHz, { durationSec, gain: 0.42 })
}

/**
 * Strums a 6-string chord with staggered downstroke or upstroke timing (35ms–50ms).
 * Returns a cancellation function to clear visual string highlight timers cleanly.
 */
export async function strumChord(
  frets: number[],
  baseFret = 1,
  options: StrumChordOptions = {},
): Promise<() => void> {
  const direction = options.direction ?? 'down'
  const strumDelayMs = Math.max(30, Math.min(240, options.strumDelayMs ?? 42))
  const durationSec = options.durationSec ?? 1.55
  const referencePitchHz = options.referencePitchHz ?? 440

  await ensureAudioContextRunning()

  const notes = computeChordFrequencies(frets, baseFret, referencePitchHz)
  const ordered = direction === 'up' ? [...notes].reverse() : notes

  const timerIds: number[] = []
  let cancelled = false

  ordered.forEach((item, idx) => {
    const offsetSec = (idx * strumDelayMs) / 1000
    void playSteelAcousticString(item.frequencyHz, {
      durationSec,
      startTimeOffsetSec: offsetSec,
      gain: 0.25,
    })

    const timerId = window.setTimeout(() => {
      if (!cancelled) {
        options.onStringActive?.(item.stringIndex)
      }
    }, idx * strumDelayMs)
    timerIds.push(timerId)
  })

  const endTimerId = window.setTimeout(() => {
    if (!cancelled) {
      options.onStringActive?.(-1)
      options.onComplete?.()
    }
  }, ordered.length * strumDelayMs + 240)
  timerIds.push(endTimerId)

  return () => {
    cancelled = true
    timerIds.forEach((id) => window.clearTimeout(id))
    options.onStringActive?.(-1)
  }
}
