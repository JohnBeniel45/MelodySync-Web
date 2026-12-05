import type { MetronomeBeatEvent, TimeSignature } from '../types/melodysync'
import { ensureAudioContextRunning, getMasterOutputNode } from './audioContext'

export const MIN_METRONOME_BPM = 40
export const MAX_METRONOME_BPM = 240

export const STANDARD_TIME_SIGNATURES: TimeSignature[] = [
  { beatsPerBar: 4, noteValue: 4, label: '4/4' },
  { beatsPerBar: 3, noteValue: 4, label: '3/4' },
  { beatsPerBar: 2, noteValue: 4, label: '2/4' },
  { beatsPerBar: 6, noteValue: 8, label: '6/8' },
  { beatsPerBar: 5, noteValue: 4, label: '5/4' },
  { beatsPerBar: 7, noteValue: 8, label: '7/8' },
  { beatsPerBar: 9, noteValue: 8, label: '9/8' },
  { beatsPerBar: 12, noteValue: 8, label: '12/8' },
  { beatsPerBar: 3, noteValue: 8, label: '3/8' },
  { beatsPerBar: 2, noteValue: 2, label: '2/2' },
  { beatsPerBar: 1, noteValue: 4, label: '1/4' },
]

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 120
  return Math.max(MIN_METRONOME_BPM, Math.min(MAX_METRONOME_BPM, Math.round(bpm)))
}

export class TapTempoTracker {
  private tapTimestamps: number[] = []
  private readonly resetTimeoutMs = 2500
  private readonly maxHistory = 5

  registerTap(nowMs = performance.now()): {
    tapCount: number
    bpm: number | null
  } {
    const last = this.tapTimestamps[this.tapTimestamps.length - 1]
    if (last !== undefined && nowMs - last > this.resetTimeoutMs) {
      this.tapTimestamps = []
    }

    this.tapTimestamps.push(nowMs)
    if (this.tapTimestamps.length > this.maxHistory) {
      this.tapTimestamps.shift()
    }

    if (this.tapTimestamps.length < 3) {
      return { tapCount: this.tapTimestamps.length, bpm: null }
    }

    let totalInterval = 0
    for (let i = 1; i < this.tapTimestamps.length; i++) {
      totalInterval += this.tapTimestamps[i] - this.tapTimestamps[i - 1]
    }
    const avgInterval = totalInterval / (this.tapTimestamps.length - 1)
    if (avgInterval <= 0) {
      return { tapCount: this.tapTimestamps.length, bpm: null }
    }

    return {
      tapCount: this.tapTimestamps.length,
      bpm: clampBpm(60000 / avgInterval),
    }
  }

  reset(): void {
    this.tapTimestamps = []
  }
}

/**
 * Sample-accurate Web Audio lookahead metronome scheduler.
 * Uses a 25ms lookahead interval + 100ms audio schedule-ahead window so tempo
 * never drifts across tab switches or UI animations.
 */
export class MetronomeClock {
  private audioCtx: AudioContext | null = null
  private timerId: number | null = null
  private rafId: number | null = null

  private isPlaying = false
  private bpm = 120
  private timeSignature: TimeSignature = STANDARD_TIME_SIGNATURES[0] // 4/4
  private currentBeat = 0
  private nextNoteTime = 0

  private readonly lookaheadMs = 25
  private readonly scheduleAheadSec = 0.1

  private pendingVisualBeats: MetronomeBeatEvent[] = []
  private onBeatCallback?: (event: MetronomeBeatEvent) => void

  constructor(options?: {
    bpm?: number
    timeSignature?: TimeSignature
    onBeat?: (event: MetronomeBeatEvent) => void
  }) {
    if (options?.bpm !== undefined) this.bpm = clampBpm(options.bpm)
    if (options?.timeSignature) this.timeSignature = options.timeSignature
    this.onBeatCallback = options?.onBeat
  }

  setOnBeat(callback: (event: MetronomeBeatEvent) => void): void {
    this.onBeatCallback = callback
  }

  setBpm(nextBpm: number): void {
    this.bpm = clampBpm(nextBpm)
  }

  setTimeSignature(nextSig: TimeSignature): void {
    this.timeSignature = nextSig
    this.currentBeat = 0
  }

  getRunning(): boolean {
    return this.isPlaying
  }

  async start(): Promise<void> {
    if (this.isPlaying) return
    const ctx = await ensureAudioContextRunning()
    this.audioCtx = ctx
    this.isPlaying = true
    this.currentBeat = 0
    this.pendingVisualBeats = []
    this.nextNoteTime = ctx.currentTime + 0.02

    this.timerId = window.setInterval(this.scheduler, this.lookaheadMs)
    this.scheduler()
    this.visualLoop()
  }

  stop(): void {
    this.isPlaying = false
    if (this.timerId !== null) {
      window.clearInterval(this.timerId)
      this.timerId = null
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.pendingVisualBeats = []
    this.currentBeat = 0
  }

  private scheduler = (): void => {
    if (!this.isPlaying || !this.audioCtx) return

    while (this.nextNoteTime < this.audioCtx.currentTime + this.scheduleAheadSec) {
      const beatIndex = this.currentBeat % this.timeSignature.beatsPerBar
      const isAccent = beatIndex === 0

      this.scheduleClick(this.nextNoteTime, isAccent)
      this.pendingVisualBeats.push({
        beatIndex,
        isAccent,
        bpm: this.bpm,
        timeSignature: this.timeSignature,
        audioTime: this.nextNoteTime,
      })

      const secondsPerBeat = 60.0 / this.bpm
      this.nextNoteTime += secondsPerBeat
      this.currentBeat = (beatIndex + 1) % this.timeSignature.beatsPerBar
    }
  }

  private visualLoop = (): void => {
    if (!this.isPlaying || !this.audioCtx) return

    const now = this.audioCtx.currentTime
    while (
      this.pendingVisualBeats.length > 0 &&
      this.pendingVisualBeats[0].audioTime <= now + 0.008
    ) {
      const event = this.pendingVisualBeats.shift()!
      this.onBeatCallback?.(event)
    }

    this.rafId = requestAnimationFrame(this.visualLoop)
  }

  private scheduleClick(audioTime: number, isAccentedBeat: boolean): void {
    const ctx = this.audioCtx
    if (!ctx) return

    const masterBus = getMasterOutputNode(ctx)
    const duration = 0.045
    const primaryFreq = isAccentedBeat ? 2500 : 1350
    const bodyFreq = isAccentedBeat ? 1250 : 780

    // Primary crisp transient sine matching Android MetronomeScreen.kt
    const oscPrimary = ctx.createOscillator()
    oscPrimary.type = 'sine'
    oscPrimary.frequency.setValueAtTime(primaryFreq, audioTime)

    // Secondary woodblock body resonance
    const oscBody = ctx.createOscillator()
    oscBody.type = 'triangle'
    oscBody.frequency.setValueAtTime(bodyFreq, audioTime)

    const gainNode = ctx.createGain()
    const peakGain = isAccentedBeat ? 0.82 : 0.56
    gainNode.gain.setValueAtTime(0.0001, audioTime)
    gainNode.gain.linearRampToValueAtTime(peakGain, audioTime + 0.0015)
    gainNode.gain.exponentialRampToValueAtTime(0.0005, audioTime + duration)

    const bodyGain = ctx.createGain()
    bodyGain.gain.setValueAtTime(0.28, audioTime)
    bodyGain.gain.exponentialRampToValueAtTime(0.001, audioTime + 0.025)

    oscPrimary.connect(gainNode)
    oscBody.connect(bodyGain)
    bodyGain.connect(gainNode)
    gainNode.connect(masterBus)

    oscPrimary.start(audioTime)
    oscBody.start(audioTime)
    oscPrimary.stop(audioTime + duration + 0.01)
    oscBody.stop(audioTime + duration + 0.01)

    oscPrimary.onended = () => {
      gainNode.disconnect()
    }
  }
}

/**
 * Convenience one-shot metronome tick sound for tap-tempo or UI previews.
 */
export async function playMetronomeTickSound(isAccentedBeat = false): Promise<void> {
  const ctx = await ensureAudioContextRunning()
  const masterBus = getMasterOutputNode(ctx)
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(isAccentedBeat ? 2500 : 1350, now)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(isAccentedBeat ? 0.78 : 0.52, now + 0.0015)
  gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045)

  osc.connect(gain)
  gain.connect(masterBus)
  osc.start(now)
  osc.stop(now + 0.055)
  osc.onended = () => gain.disconnect()
}
