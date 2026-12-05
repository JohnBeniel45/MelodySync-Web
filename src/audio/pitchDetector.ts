import type {
  ConcertPitchHz,
  GuitarStandardString,
  GuitarTuningPreset,
  PitchDetectorErrorCode,
  PitchReading,
} from '../types/melodysync'
import { ensureAudioContextRunning } from './audioContext'

const CHROMATIC_NOTES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

export const STANDARD_GUITAR_STRINGS: GuitarStandardString[] = [
  { stringNumber: 6, note: 'E', octave: 2, targetFrequency: 82.41, displayName: 'E2' },
  { stringNumber: 5, note: 'A', octave: 2, targetFrequency: 110.0, displayName: 'A2' },
  { stringNumber: 4, note: 'D', octave: 3, targetFrequency: 146.83, displayName: 'D3' },
  { stringNumber: 3, note: 'G', octave: 3, targetFrequency: 196.0, displayName: 'G3' },
  { stringNumber: 2, note: 'B', octave: 3, targetFrequency: 246.94, displayName: 'B3' },
  { stringNumber: 1, note: 'E', octave: 4, targetFrequency: 329.63, displayName: 'E4' },
]

export const GUITAR_TUNING_PRESETS: GuitarTuningPreset[] = [
  {
    id: 'standard',
    name: 'Standard E (E-A-D-G-B-E)',
    shortLabel: 'Standard E',
    strings: STANDARD_GUITAR_STRINGS,
  },
  {
    id: 'drop-d',
    name: 'Drop D (D-A-D-G-B-E)',
    shortLabel: 'Drop D',
    strings: [
      { stringNumber: 6, note: 'D', octave: 2, targetFrequency: 73.42, displayName: 'D2' },
      ...STANDARD_GUITAR_STRINGS.slice(1),
    ],
  },
  {
    id: 'dadgad',
    name: 'DADGAD',
    shortLabel: 'DADGAD',
    strings: [
      { stringNumber: 6, note: 'D', octave: 2, targetFrequency: 73.42, displayName: 'D2' },
      { stringNumber: 5, note: 'A', octave: 2, targetFrequency: 110.0, displayName: 'A2' },
      { stringNumber: 4, note: 'D', octave: 3, targetFrequency: 146.83, displayName: 'D3' },
      { stringNumber: 3, note: 'G', octave: 3, targetFrequency: 196.0, displayName: 'G3' },
      { stringNumber: 2, note: 'A', octave: 3, targetFrequency: 220.0, displayName: 'A3' },
      { stringNumber: 1, note: 'D', octave: 4, targetFrequency: 293.66, displayName: 'D4' },
    ],
  },
  {
    id: 'half-step-down',
    name: 'Half Step Down (Eb-Ab-Db-Gb-Bb-Eb)',
    shortLabel: 'Eb Standard',
    strings: [
      { stringNumber: 6, note: 'Eb', octave: 2, targetFrequency: 77.78, displayName: 'Eb2' },
      { stringNumber: 5, note: 'Ab', octave: 2, targetFrequency: 103.83, displayName: 'Ab2' },
      { stringNumber: 4, note: 'Db', octave: 3, targetFrequency: 138.59, displayName: 'Db3' },
      { stringNumber: 3, note: 'Gb', octave: 3, targetFrequency: 185.0, displayName: 'Gb3' },
      { stringNumber: 2, note: 'Bb', octave: 3, targetFrequency: 233.08, displayName: 'Bb3' },
      { stringNumber: 1, note: 'Eb', octave: 4, targetFrequency: 311.13, displayName: 'Eb4' },
    ],
  },
  {
    id: 'open-d',
    name: 'Open D (D-A-D-F#-A-D)',
    shortLabel: 'Open D',
    strings: [
      { stringNumber: 6, note: 'D', octave: 2, targetFrequency: 73.42, displayName: 'D2' },
      { stringNumber: 5, note: 'A', octave: 2, targetFrequency: 110.0, displayName: 'A2' },
      { stringNumber: 4, note: 'D', octave: 3, targetFrequency: 146.83, displayName: 'D3' },
      { stringNumber: 3, note: 'F#', octave: 3, targetFrequency: 185.0, displayName: 'F#3' },
      { stringNumber: 2, note: 'A', octave: 3, targetFrequency: 220.0, displayName: 'A3' },
      { stringNumber: 1, note: 'D', octave: 4, targetFrequency: 293.66, displayName: 'D4' },
    ],
  },
  {
    id: 'open-g',
    name: 'Open G (D-G-D-G-B-D)',
    shortLabel: 'Open G',
    strings: [
      { stringNumber: 6, note: 'D', octave: 2, targetFrequency: 73.42, displayName: 'D2' },
      { stringNumber: 5, note: 'G', octave: 2, targetFrequency: 98.0, displayName: 'G2' },
      { stringNumber: 4, note: 'D', octave: 3, targetFrequency: 146.83, displayName: 'D3' },
      { stringNumber: 3, note: 'G', octave: 3, targetFrequency: 196.0, displayName: 'G3' },
      { stringNumber: 2, note: 'B', octave: 3, targetFrequency: 246.94, displayName: 'B3' },
      { stringNumber: 1, note: 'D', octave: 4, targetFrequency: 293.66, displayName: 'D4' },
    ],
  },
]

export function scaleFrequencyForA4(baseFreq440: number, referenceA4Hz: number): number {
  return baseFreq440 * (referenceA4Hz / 440)
}

export function computeCentsDeviation(detectedHz: number, targetHz: number): number {
  if (detectedHz <= 0 || targetHz <= 0) return 0
  return 1200 * Math.log2(detectedHz / targetHz)
}

export function frequencyToNearestNote(
  freqHz: number,
  referenceA4Hz = 440,
): { note: string; octave: number; targetFrequency: number; cents: number } {
  if (freqHz <= 0) {
    return { note: 'E', octave: 2, targetFrequency: scaleFrequencyForA4(82.41, referenceA4Hz), cents: 0 }
  }
  const midiFloat = 69 + 12 * Math.log2(freqHz / referenceA4Hz)
  const midiNearest = Math.round(midiFloat)
  const note = CHROMATIC_NOTES[((midiNearest % 12) + 12) % 12]
  const octave = Math.floor(midiNearest / 12) - 1
  const targetFrequency = referenceA4Hz * Math.pow(2, (midiNearest - 69) / 12)
  const cents = (midiFloat - midiNearest) * 100
  return { note, octave, targetFrequency, cents }
}

export interface PitchDetectorOptions {
  referencePitchHz?: ConcertPitchHz
  autoDetect?: boolean
  selectedStringIndex?: number
  tuningStrings?: GuitarStandardString[]
  preciseMode?: boolean
  onFrame?: (reading: PitchReading) => void
  onError?: (code: PitchDetectorErrorCode, message: string) => void
}

const DEFAULT_FFT_SIZE = 4096
const MIN_PITCH_HZ = 60
const MAX_PITCH_HZ = 950
const RMS_NOISE_GATE = 280 / 32768
const YIN_THRESHOLD = 0.16
const CLARITY_GATE = 0.68

export class WebPitchDetector {
  private audioCtx: AudioContext | null = null
  private mediaStream: MediaStream | null = null
  private sourceNode: MediaStreamAudioSourceNode | null = null
  private analyserNode: AnalyserNode | null = null
  private rafId: number | null = null
  private isRunning = false

  private timeDomainBuffer = new Float32Array(DEFAULT_FFT_SIZE)
  private yinBuffer = new Float64Array(DEFAULT_FFT_SIZE / 2)

  private referencePitchHz: ConcertPitchHz
  private autoDetect: boolean
  private selectedStringIndex: number
  private tuningStrings: GuitarStandardString[]
  private preciseMode: boolean
  private onFrame?: (reading: PitchReading) => void
  private onError?: (code: PitchDetectorErrorCode, message: string) => void

  private smoothedFreq = 0
  private smoothedCents = 0
  private latestReading: PitchReading

  constructor(options: PitchDetectorOptions = {}) {
    this.referencePitchHz = options.referencePitchHz ?? 440
    this.autoDetect = options.autoDetect ?? true
    this.selectedStringIndex = options.selectedStringIndex ?? 0
    this.tuningStrings = options.tuningStrings ?? STANDARD_GUITAR_STRINGS
    this.preciseMode = options.preciseMode ?? false
    this.onFrame = options.onFrame
    this.onError = options.onError

    const initialString = this.tuningStrings[this.selectedStringIndex] ?? STANDARD_GUITAR_STRINGS[0]
    const scaledTarget = scaleFrequencyForA4(initialString.targetFrequency, this.referencePitchHz)
    this.smoothedFreq = scaledTarget

    this.latestReading = {
      frequencyHz: 0,
      smoothedFrequencyHz: scaledTarget,
      clarity: 0,
      rms: 0,
      hasSignal: false,
      detectedNote: initialString.note,
      detectedOctave: initialString.octave,
      targetStringIndex: this.selectedStringIndex,
      targetString: initialString,
      targetFrequencyHz: scaledTarget,
      centsDeviation: 0,
      isInTune: false,
      timestampMs: 0,
    }
  }

  getLatestReading(): PitchReading {
    return this.latestReading
  }

  setCallbacks(callbacks: {
    onFrame?: (reading: PitchReading) => void
    onError?: (code: PitchDetectorErrorCode, message: string) => void
  }): void {
    this.onFrame = callbacks.onFrame
    this.onError = callbacks.onError
  }

  updateConfig(patch: {
    referencePitchHz?: ConcertPitchHz
    autoDetect?: boolean
    selectedStringIndex?: number
    tuningStrings?: GuitarStandardString[]
    preciseMode?: boolean
  }): void {
    if (patch.referencePitchHz !== undefined) this.referencePitchHz = patch.referencePitchHz
    if (patch.autoDetect !== undefined) this.autoDetect = patch.autoDetect
    if (patch.tuningStrings !== undefined) this.tuningStrings = patch.tuningStrings
    if (patch.selectedStringIndex !== undefined) {
      this.selectedStringIndex = Math.max(
        0,
        Math.min(this.tuningStrings.length - 1, patch.selectedStringIndex),
      )
    }
    if (patch.preciseMode !== undefined) this.preciseMode = patch.preciseMode
  }

  async start(): Promise<boolean> {
    if (this.isRunning) return true

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      this.emitError('unsupported', 'Microphone capture is not supported in this browser.')
      return false
    }

    try {
      const ctx = await ensureAudioContextRunning()
      if (ctx.state === 'suspended') {
        this.emitError('suspended', 'Browser audio is suspended. Click anywhere to activate.')
        return false
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      })

      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = DEFAULT_FFT_SIZE
      analyser.smoothingTimeConstant = 0

      source.connect(analyser)

      this.audioCtx = ctx
      this.mediaStream = stream
      this.sourceNode = source
      this.analyserNode = analyser
      this.timeDomainBuffer = new Float32Array(analyser.fftSize)
      this.yinBuffer = new Float64Array(analyser.fftSize / 2)
      this.isRunning = true

      this.loop()
      return true
    } catch (err) {
      this.stop()
      const { code, message } = this.classifyGetUserMediaError(err)
      this.emitError(code, message)
      return false
    }
  }

  stop(): void {
    this.isRunning = false
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    try {
      this.sourceNode?.disconnect()
    } catch {
      // Ignore disconnect errors during teardown
    }
    try {
      this.analyserNode?.disconnect()
    } catch {
      // Ignore disconnect errors during teardown
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop()
      }
    }
    this.sourceNode = null
    this.analyserNode = null
    this.mediaStream = null
  }

  private loop = (): void => {
    if (!this.isRunning || !this.analyserNode || !this.audioCtx) return

    this.analyserNode.getFloatTimeDomainData(this.timeDomainBuffer)
    const result = this.detectYinPitch(this.timeDomainBuffer, this.audioCtx.sampleRate)
    const now = performance.now()

    if (result.frequencyHz > 0) {
      const freqAlpha = this.preciseMode ? 0.48 : 0.32
      this.smoothedFreq =
        this.smoothedFreq > 0
          ? this.smoothedFreq * (1 - freqAlpha) + result.frequencyHz * freqAlpha
          : result.frequencyHz

      if (this.autoDetect) {
        const closest = this.findClosestStringIndex(this.smoothedFreq)
        if (closest.minDiffHz < 45) {
          this.selectedStringIndex = closest.index
        }
      }

      const targetString =
        this.tuningStrings[this.selectedStringIndex] ?? STANDARD_GUITAR_STRINGS[0]
      const targetFreq = scaleFrequencyForA4(
        targetString.targetFrequency,
        this.referencePitchHz,
      )
      const rawCents = computeCentsDeviation(this.smoothedFreq, targetFreq)
      const clampedCents = Math.max(-50, Math.min(50, rawCents))
      const centsAlpha = this.preciseMode ? 0.52 : 0.35
      this.smoothedCents =
        this.smoothedCents * (1 - centsAlpha) + clampedCents * centsAlpha

      const nearest = frequencyToNearestNote(this.smoothedFreq, this.referencePitchHz)

      this.latestReading = {
        frequencyHz: result.frequencyHz,
        smoothedFrequencyHz: this.smoothedFreq,
        clarity: result.clarity,
        rms: result.rms,
        hasSignal: true,
        detectedNote: nearest.note,
        detectedOctave: nearest.octave,
        targetStringIndex: this.selectedStringIndex,
        targetString,
        targetFrequencyHz: targetFreq,
        centsDeviation: this.smoothedCents,
        isInTune: Math.abs(this.smoothedCents) <= 3,
        timestampMs: now,
      }
    } else {
      const targetString =
        this.tuningStrings[this.selectedStringIndex] ?? STANDARD_GUITAR_STRINGS[0]
      const targetFreq = scaleFrequencyForA4(
        targetString.targetFrequency,
        this.referencePitchHz,
      )
      this.latestReading = {
        ...this.latestReading,
        frequencyHz: 0,
        clarity: result.clarity,
        rms: result.rms,
        hasSignal: false,
        targetStringIndex: this.selectedStringIndex,
        targetString,
        targetFrequencyHz: targetFreq,
        isInTune: false,
        timestampMs: now,
      }
    }

    this.onFrame?.(this.latestReading)
    this.rafId = requestAnimationFrame(this.loop)
  }

  private findClosestStringIndex(freqHz: number): { index: number; minDiffHz: number } {
    let bestIndex = 0
    let minDiff = Number.POSITIVE_INFINITY
    for (let i = 0; i < this.tuningStrings.length; i++) {
      const target = scaleFrequencyForA4(
        this.tuningStrings[i].targetFrequency,
        this.referencePitchHz,
      )
      const diff = Math.abs(target - freqHz)
      if (diff < minDiff) {
        minDiff = diff
        bestIndex = i
      }
    }
    return { index: bestIndex, minDiffHz: minDiff }
  }

  /**
   * Zero-allocation YIN fundamental pitch estimator (60 Hz – 950 Hz).
   */
  private detectYinPitch(
    buffer: Float32Array,
    sampleRate: number,
  ): { frequencyHz: number; clarity: number; rms: number } {
    const size = buffer.length
    let sumSquares = 0
    for (let i = 0; i < size; i++) {
      const s = buffer[i]
      sumSquares += s * s
    }
    const rms = Math.sqrt(sumSquares / size)
    if (rms < RMS_NOISE_GATE) {
      return { frequencyHz: 0, clarity: 0, rms }
    }

    const halfSize = Math.floor(size / 2)
    const minLag = Math.max(2, Math.floor(sampleRate / MAX_PITCH_HZ))
    const maxLag = Math.min(Math.floor(sampleRate / MIN_PITCH_HZ), halfSize - 2)
    if (maxLag <= minLag + 1) {
      return { frequencyHz: 0, clarity: 0, rms }
    }

    const yin = this.yinBuffer
    yin[0] = 1
    let runningSum = 0

    for (let tau = 1; tau <= maxLag + 1; tau++) {
      let diffSum = 0
      for (let i = 0; i < halfSize; i++) {
        const delta = buffer[i] - buffer[i + tau]
        diffSum += delta * delta
      }
      runningSum += diffSum
      yin[tau] = runningSum > 1e-12 ? (diffSum * tau) / runningSum : 1
    }

    let bestTau = -1
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (yin[tau] < YIN_THRESHOLD) {
        while (tau + 1 <= maxLag && yin[tau + 1] < yin[tau]) {
          tau++
        }
        bestTau = tau
        break
      }
    }

    if (bestTau === -1) {
      let minVal = 1
      for (let tau = minLag; tau <= maxLag; tau++) {
        if (yin[tau] < minVal) {
          minVal = yin[tau]
          bestTau = tau
        }
      }
    }

    if (bestTau <= 0) {
      return { frequencyHz: 0, clarity: 0, rms }
    }

    const clarity = 1 - yin[bestTau]
    if (clarity < CLARITY_GATE) {
      return { frequencyHz: 0, clarity, rms }
    }

    // Parabolic interpolation around bestTau
    let refinedTau = bestTau
    if (bestTau > minLag && bestTau < maxLag) {
      const s0 = yin[bestTau - 1]
      const s1 = yin[bestTau]
      const s2 = yin[bestTau + 1]
      const denom = 2 * (s0 - 2 * s1 + s2)
      if (Math.abs(denom) > 1e-9) {
        const shift = Math.max(-0.5, Math.min(0.5, (s0 - s2) / denom))
        refinedTau += shift
      }
    }

    const frequencyHz = sampleRate / refinedTau
    if (frequencyHz < MIN_PITCH_HZ || frequencyHz > MAX_PITCH_HZ) {
      return { frequencyHz: 0, clarity, rms }
    }

    return { frequencyHz, clarity, rms }
  }

  private classifyGetUserMediaError(err: unknown): {
    code: PitchDetectorErrorCode
    message: string
  } {
    const name =
      typeof err === 'object' && err !== null && 'name' in err
        ? String((err as { name: unknown }).name)
        : ''

    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        code: 'denied',
        message: 'Microphone access denied. Enable mic permission or tap a string to hear its tone.',
      }
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        code: 'not-found',
        message: 'No microphone detected. Connect an audio input or use pitch simulation.',
      }
    }
    return {
      code: 'unknown',
      message: err instanceof Error ? err.message : 'Could not start audio input.',
    }
  }

  private emitError(code: PitchDetectorErrorCode, message: string): void {
    this.onError?.(code, message)
  }
}
