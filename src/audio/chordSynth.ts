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
 * Synchronous steel-string acoustic guitar synthesis scheduled directly
 * on a running AudioContext so zero microtask jitter occurs during strums.
 */
function scheduleSteelAcousticString(
  ctx: AudioContext,
  frequencyHz: number,
  options: AcousticStringOptions = {},
): void {
  if (frequencyHz <= 0) return

  const masterBus = getMasterOutputNode(ctx)
  const durationSec = options.durationSec ?? 1.65
  const startTime = ctx.currentTime + (options.startTimeOffsetSec ?? 0)
  const stopTime = startTime + durationSec
  const bodyBoost = frequencyHz < 180 ? 1.24 : 1.05
  const baseGain = (options.gain ?? 0.56) * bodyBoost

  // Master voice envelope (crisp 3ms plectrum attack -> warm dreadnought sustain)
  const voiceGain = ctx.createGain()
  voiceGain.gain.setValueAtTime(0.0001, startTime)
  voiceGain.gain.linearRampToValueAtTime(baseGain, startTime + 0.003)
  voiceGain.gain.exponentialRampToValueAtTime(baseGain * 0.52, startTime + 0.36)
  voiceGain.gain.exponentialRampToValueAtTime(0.0008, stopTime)

  // Dynamic brightness low-pass filter (bright bronze string pluck -> warm spruce decay)
  const toneFilter = ctx.createBiquadFilter()
  toneFilter.type = 'lowpass'
  toneFilter.Q.setValueAtTime(1.3, startTime)
  const initialCutoff = Math.min(12500, Math.max(1800, frequencyHz * 9.5))
  const sustainCutoff = Math.min(3600, Math.max(520, frequencyHz * 2.4))
  toneFilter.frequency.setValueAtTime(initialCutoff, startTime)
  toneFilter.frequency.exponentialRampToValueAtTime(sustainCutoff, startTime + 0.45)

  // Wooden Acoustic Body Resonance Filters (110 Hz air chamber + 235 Hz top wood)
  const bodyLowResonance = ctx.createBiquadFilter()
  bodyLowResonance.type = 'peaking'
  bodyLowResonance.frequency.setValueAtTime(110, startTime)
  bodyLowResonance.Q.setValueAtTime(1.8, startTime)
  bodyLowResonance.gain.setValueAtTime(4.5, startTime)

  const bodyMidResonance = ctx.createBiquadFilter()
  bodyMidResonance.type = 'peaking'
  bodyMidResonance.frequency.setValueAtTime(235, startTime)
  bodyMidResonance.Q.setValueAtTime(2.0, startTime)
  bodyMidResonance.gain.setValueAtTime(3.5, startTime)

  // Dual ±1.8c detuned triangle fundamental for natural steel-string chorus
  const detuneRatio = Math.pow(2, 1.8 / 1200)

  const oscLow = ctx.createOscillator()
  oscLow.type = 'triangle'
  oscLow.frequency.setValueAtTime(frequencyHz / detuneRatio, startTime)

  const oscHigh = ctx.createOscillator()
  oscHigh.type = 'triangle'
  oscHigh.frequency.setValueAtTime(frequencyHz * detuneRatio, startTime)

  // Bronze overtone sawtooth layer
  const oscSaw = ctx.createOscillator()
  oscSaw.type = 'sawtooth'
  oscSaw.frequency.setValueAtTime(frequencyHz, startTime)

  const sawGain = ctx.createGain()
  sawGain.gain.setValueAtTime(0.28, startTime)
  sawGain.gain.exponentialRampToValueAtTime(0.05, startTime + 0.48)

  // Octave & 12th harmonic shimmer (H2 + H3)
  const oscHarmonic2 = ctx.createOscillator()
  oscHarmonic2.type = 'sine'
  oscHarmonic2.frequency.setValueAtTime(frequencyHz * 2, startTime)

  const h2Gain = ctx.createGain()
  h2Gain.gain.setValueAtTime(0.26 * bodyBoost, startTime)
  h2Gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec * 0.65)

  const oscHarmonic3 = ctx.createOscillator()
  oscHarmonic3.type = 'sine'
  oscHarmonic3.frequency.setValueAtTime(frequencyHz * 3, startTime)

  const h3Gain = ctx.createGain()
  h3Gain.gain.setValueAtTime(0.14, startTime)
  h3Gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec * 0.4)

  // Realistic plectrum / pick attack transient
  const noiseSource = ctx.createBufferSource()
  noiseSource.buffer = getSharedNoiseBuffer(ctx)

  const pickFilter = ctx.createBiquadFilter()
  pickFilter.type = 'bandpass'
  pickFilter.frequency.setValueAtTime(
    Math.min(5200, Math.max(1900, frequencyHz * 6.5)),
    startTime,
  )
  pickFilter.Q.setValueAtTime(1.15, startTime)

  const pickGain = ctx.createGain()
  pickGain.gain.setValueAtTime(0.0001, startTime)
  pickGain.gain.linearRampToValueAtTime(0.32, startTime + 0.0015)
  pickGain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.024)

  oscLow.connect(toneFilter)
  oscHigh.connect(toneFilter)
  oscSaw.connect(sawGain)
  sawGain.connect(toneFilter)
  oscHarmonic2.connect(h2Gain)
  h2Gain.connect(toneFilter)
  oscHarmonic3.connect(h3Gain)
  h3Gain.connect(toneFilter)

  noiseSource.connect(pickFilter)
  pickFilter.connect(pickGain)
  pickGain.connect(voiceGain)

  toneFilter.connect(bodyLowResonance)
  bodyLowResonance.connect(bodyMidResonance)
  bodyMidResonance.connect(voiceGain)
  voiceGain.connect(masterBus)

  oscLow.start(startTime)
  oscHigh.start(startTime)
  oscSaw.start(startTime)
  oscHarmonic2.start(startTime)
  oscHarmonic3.start(startTime)
  noiseSource.start(startTime)

  oscLow.stop(stopTime + 0.02)
  oscHigh.stop(stopTime + 0.02)
  oscSaw.stop(stopTime + 0.02)
  oscHarmonic2.stop(stopTime + 0.02)
  oscHarmonic3.stop(stopTime + 0.02)
  noiseSource.stop(startTime + 0.04)

  oscLow.onended = () => {
    voiceGain.disconnect()
    toneFilter.disconnect()
    bodyLowResonance.disconnect()
    bodyMidResonance.disconnect()
  }
}

export async function playSteelAcousticString(
  frequencyHz: number,
  options: AcousticStringOptions = {},
): Promise<void> {
  if (frequencyHz <= 0) return
  const ctx = await ensureAudioContextRunning()
  scheduleSteelAcousticString(ctx, frequencyHz, options)
}

export async function playGuitarStringTone(
  frequencyHz: number,
  durationSec = 1.65,
): Promise<void> {
  if (frequencyHz <= 0) return
  const ctx = await ensureAudioContextRunning()
  scheduleSteelAcousticString(ctx, frequencyHz, { durationSec, gain: 0.58 })
}

/**
 * Strums a 6-string chord with staggered downstroke (low E -> high e) or
 * upstroke (high e -> low E) timing, ensuring AudioContext is resumed first
 * so the very first click plays cleanly and loudly.
 */
export async function strumChord(
  frets: number[],
  baseFret = 1,
  options: StrumChordOptions = {},
): Promise<() => void> {
  const direction = options.direction ?? 'down'
  const strumDelayMs = Math.max(28, Math.min(240, options.strumDelayMs ?? 42))
  const durationSec = options.durationSec ?? 1.65
  const referencePitchHz = options.referencePitchHz ?? 440

  const ctx = await ensureAudioContextRunning()

  const notes = computeChordFrequencies(frets, baseFret, referencePitchHz)
  const ordered = direction === 'up' ? [...notes].reverse() : notes

  const timerIds: number[] = []
  let cancelled = false

  ordered.forEach((item, idx) => {
    const offsetSec = (idx * strumDelayMs) / 1000
    scheduleSteelAcousticString(ctx, item.frequencyHz, {
      durationSec,
      startTimeOffsetSec: offsetSec,
      gain: 0.34,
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
  }, ordered.length * strumDelayMs + 260)
  timerIds.push(endTimerId)

  return () => {
    cancelled = true
    timerIds.forEach((id) => window.clearTimeout(id))
    options.onStringActive?.(-1)
  }
}

export interface ArticulatedStrumOptions {
  stroke: 'D' | 'U' | 'X'
  accent?: boolean
  durationSec?: number
  referencePitchHz?: number
  onStringActive?: (stringIndex: number) => void
  onComplete?: () => void
}

function schedulePercussiveChuck(ctx: AudioContext, gainLevel = 0.56): void {
  const masterBus = getMasterOutputNode(ctx)
  const now = ctx.currentTime

  // 1. Damped bronze string-slap transient
  const noiseSource = ctx.createBufferSource()
  noiseSource.buffer = getSharedNoiseBuffer(ctx)
  const slapFilter = ctx.createBiquadFilter()
  slapFilter.type = 'bandpass'
  slapFilter.frequency.setValueAtTime(1450, now)
  slapFilter.Q.setValueAtTime(1.4, now)

  const slapGain = ctx.createGain()
  slapGain.gain.setValueAtTime(0.0001, now)
  slapGain.gain.linearRampToValueAtTime(gainLevel * 0.85, now + 0.004)
  slapGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.058)

  noiseSource.connect(slapFilter)
  slapFilter.connect(slapGain)
  slapGain.connect(masterBus)
  noiseSource.start(now)
  noiseSource.stop(now + 0.065)

  // 2. Low woody palm-mute body thump
  const thumpOsc = ctx.createOscillator()
  thumpOsc.type = 'triangle'
  thumpOsc.frequency.setValueAtTime(132, now)
  thumpOsc.frequency.exponentialRampToValueAtTime(64, now + 0.065)

  const thumpGain = ctx.createGain()
  thumpGain.gain.setValueAtTime(0.0001, now)
  thumpGain.gain.linearRampToValueAtTime(gainLevel * 0.72, now + 0.005)
  thumpGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075)

  thumpOsc.connect(thumpGain)
  thumpGain.connect(masterBus)
  thumpOsc.start(now)
  thumpOsc.stop(now + 0.085)

  thumpOsc.onended = () => {
    slapGain.disconnect()
    slapFilter.disconnect()
    thumpGain.disconnect()
  }
}

export async function playPercussiveChuck(gain = 0.56): Promise<void> {
  const ctx = await ensureAudioContextRunning()
  schedulePercussiveChuck(ctx, gain)
}

/**
 * Plays a single articulated acoustic stroke ('D' downstroke, 'U' bright treble upstroke, or 'X' percussive chuck).
 */
export async function strumArticulatedChord(
  frets: number[],
  baseFret = 1,
  options: ArticulatedStrumOptions,
): Promise<() => void> {
  const { stroke, accent = false, durationSec = 1.25, referencePitchHz = 440 } =
    options
  const ctx = await ensureAudioContextRunning()

  if (stroke === 'X') {
    schedulePercussiveChuck(ctx, accent ? 0.64 : 0.54)
    const endTimer = window.setTimeout(() => {
      options.onStringActive?.(-1)
      options.onComplete?.()
    }, 150)
    return () => {
      window.clearTimeout(endTimer)
      options.onStringActive?.(-1)
    }
  }

  const allNotes = computeChordFrequencies(frets, baseFret, referencePitchHz)
  const isUp = stroke === 'U'

  // Upstrokes naturally emphasize the upper treble strings (D, G, B, e)
  const trebleNotes = allNotes.filter((n) => n.stringIndex >= 2)
  const activeNotes =
    isUp && trebleNotes.length >= 2 ? [...trebleNotes].reverse() : allNotes

  const spreadMs = isUp ? 24 : 32
  const baseGain = isUp
    ? accent
      ? 0.40
      : 0.32
    : accent
      ? 0.42
      : 0.34

  const timerIds: number[] = []
  let cancelled = false

  activeNotes.forEach((item, idx) => {
    const offsetSec = (idx * spreadMs) / 1000
    scheduleSteelAcousticString(ctx, item.frequencyHz, {
      durationSec,
      startTimeOffsetSec: offsetSec,
      gain: baseGain,
    })

    const tId = window.setTimeout(() => {
      if (!cancelled) {
        options.onStringActive?.(item.stringIndex)
      }
    }, idx * spreadMs)
    timerIds.push(tId)
  })

  const endTimerId = window.setTimeout(() => {
    if (!cancelled) {
      options.onStringActive?.(-1)
      options.onComplete?.()
    }
  }, activeNotes.length * spreadMs + 220)
  timerIds.push(endTimerId)

  return () => {
    cancelled = true
    timerIds.forEach((id) => window.clearTimeout(id))
    options.onStringActive?.(-1)
  }
}

/**
 * Subtle harmonic acoustic bell chime played during Light <-> Dark celestial transition.
 */
export async function playThemeTransitionChime(toDark: boolean): Promise<void> {
  try {
    const ctx = await ensureAudioContextRunning()
    const masterBus = getMasterOutputNode(ctx)
    const freqs = toDark ? [523.25, 392.0] : [392.0, 587.33] // C5->G4 dusk, G4->D5 dawn

    freqs.forEach((hz, idx) => {
      const start = ctx.currentTime + idx * 0.085
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0004, start + 0.68)

      osc.connect(gain)
      gain.connect(masterBus)
      osc.start(start)
      osc.stop(start + 0.72)
      osc.onended = () => gain.disconnect()
    })
  } catch {
    // Silently skip chime if audio playback is not allowed
  }
}
