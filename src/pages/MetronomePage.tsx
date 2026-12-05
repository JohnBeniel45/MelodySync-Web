import { motion } from 'framer-motion'
import { Minus, Pause, Play, Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MetronomeClock,
  STANDARD_TIME_SIGNATURES,
  TapTempoTracker,
  clampBpm,
  playMetronomeTickSound,
} from '../audio/metronomeClock'
import { RotaryDial } from '../components/metronome/RotaryDial'
import { StudioCard } from '../components/ui/StudioPrimitives'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import type { TimeSignature } from '../types/melodysync'
import { MOTION_SPRINGS } from '../utils/designTokens'

const TEMPO_PRESETS = [
  { label: 'Largo', bpm: 56 },
  { label: 'Andante', bpm: 76 },
  { label: 'Moderato', bpm: 104 },
  { label: 'Allegro', bpm: 128 },
  { label: 'Presto', bpm: 168 },
] as const

export function MetronomePage() {
  const { react } = useTunaBuddy()

  const [bpm, setBpm] = useState(112)
  const [timeSignature, setTimeSignature] = useState<TimeSignature>(
    STANDARD_TIME_SIGNATURES[3] ?? STANDARD_TIME_SIGNATURES[0],
  )
  const [isPlaying, setIsPlaying] = useState(false)
  const [activeBeatIdx, setActiveBeatIdx] = useState(0)
  const [isAccentBeat, setIsAccentBeat] = useState(true)
  const [beatPulseNonce, setBeatPulseNonce] = useState(0)

  const clockRef = useRef<MetronomeClock | null>(null)
  const tapTrackerRef = useRef<TapTempoTracker | null>(null)

  useEffect(() => {
    tapTrackerRef.current = new TapTempoTracker()
    const clock = new MetronomeClock({
      bpm: 112,
      timeSignature: STANDARD_TIME_SIGNATURES[3] ?? STANDARD_TIME_SIGNATURES[0],
      onBeat: (event) => {
        setActiveBeatIdx(event.beatIndex)
        setIsAccentBeat(event.isAccent)
        setBeatPulseNonce((n) => n + 1)
      },
    })
    clockRef.current = clock
    return () => {
      clock.stop()
      clockRef.current = null
      tapTrackerRef.current = null
    }
  }, [])

  const updateBpm = useCallback((nextRaw: number) => {
    const clamped = clampBpm(nextRaw)
    setBpm(clamped)
    clockRef.current?.setBpm(clamped)
  }, [])

  const handleTogglePlay = useCallback(async () => {
    const clock = clockRef.current
    if (!clock) return
    if (isPlaying) {
      clock.stop()
      setIsPlaying(false)
      setActiveBeatIdx(0)
    } else {
      clock.setBpm(bpm)
      clock.setTimeSignature(timeSignature)
      await clock.start()
      setIsPlaying(true)
      react('FOCUSED', `Locked groove at ${bpm} BPM (${timeSignature.label}).`)
    }
  }, [bpm, isPlaying, react, timeSignature])

  const handleTapTempo = useCallback(() => {
    const tracker = tapTrackerRef.current
    if (!tracker) return
    void playMetronomeTickSound(true)
    const result = tracker.registerTap()
    if (result.bpm !== null) {
      updateBpm(result.bpm)
    }
  }, [updateBpm])

  const handleChangeTimeSig = useCallback((sig: TimeSignature) => {
    setTimeSignature(sig)
    setActiveBeatIdx(0)
    clockRef.current?.setTimeSignature(sig)
  }, [])

  // Keyboard shortcuts: Space to start/stop, ArrowUp/ArrowDown to step BPM
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        void handleTogglePlay()
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowRight') {
        e.preventDefault()
        updateBpm(bpm + 1)
      } else if (e.code === 'ArrowDown' || e.code === 'ArrowLeft') {
        e.preventDefault()
        updateBpm(bpm - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [bpm, handleTogglePlay, updateBpm])

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Metronome
          </h1>
          <p className="text-xs text-text-muted">
            {bpm} BPM • {timeSignature.label} Time • Spacebar to toggle
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleTogglePlay()}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-bold shadow-md transition cursor-pointer ${
            isPlaying
              ? 'bg-rose-500 text-white'
              : 'bg-text-primary text-canvas hover:brightness-110'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="h-4 w-4" />
              Stop Clock
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Start Clock
            </>
          )}
        </button>
      </div>

      {/* Zero-Scroll Two-Column Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Rotary Tempo Dial */}
        <StudioCard
          elevated
          className="lg:col-span-6 p-4 sm:p-5 flex flex-col items-center justify-center"
        >
          <RotaryDial
            bpm={bpm}
            onBpmChange={updateBpm}
            isPlaying={isPlaying}
            isAccentBeat={isAccentBeat}
            beatPulseNonce={beatPulseNonce}
            onTogglePlay={() => void handleTogglePlay()}
            onTapTempo={handleTapTempo}
          />
        </StudioCard>

        {/* Right: Beat Visualizer, Time Signatures & Speed Stepper */}
        <div className="lg:col-span-6 flex flex-col gap-3.5">
          {/* Measure Beat Dots */}
          <StudioCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Beat Pulse
              </span>
              <span className="font-mono text-xs font-bold text-amber">
                Beat {isPlaying ? activeBeatIdx + 1 : 1} / {timeSignature.beatsPerBar}
              </span>
            </div>

            <div className="flex items-center justify-center gap-3 py-2">
              {Array.from(
                { length: timeSignature.beatsPerBar },
                (_, idx) => {
                  const isCurrent = isPlaying && activeBeatIdx === idx
                  const isOne = idx === 0
                  return (
                    <motion.div
                      key={idx}
                      animate={
                        isCurrent ? { scale: [1.3, 1.08] } : { scale: 1 }
                      }
                      transition={MOTION_SPRINGS.beatPulse}
                      className={`flex items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                        isOne ? 'h-11 w-11' : 'h-9 w-9'
                      } ${
                        isCurrent
                          ? isOne
                            ? 'bg-amber text-[#09090B] border-amber shadow-[0_0_20px_rgba(245,158,11,0.5)]'
                            : 'bg-emerald-500 text-[#09090B] border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                          : 'liquid-glass-pill text-text-secondary'
                      }`}
                    >
                      {idx + 1}
                    </motion.div>
                  )
                },
              )}
            </div>
          </StudioCard>

          {/* Time Signature Selection */}
          <StudioCard className="p-4 space-y-2.5">
            <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">
              Time Signature
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {STANDARD_TIME_SIGNATURES.map((sig) => {
                const active = sig.label === timeSignature.label
                return (
                  <button
                    key={sig.label}
                    type="button"
                    onClick={() => handleChangeTimeSig(sig)}
                    className={`rounded-2xl py-2 font-mono text-xs font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-amber text-[#09090B] border-amber shadow-sm'
                        : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {sig.label}
                  </button>
                )
              })}
            </div>
          </StudioCard>

          {/* Fine Stepper & Classic Tempo Presets */}
          <StudioCard className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Fine Step & Presets
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateBpm(bpm - 5)}
                  className="rounded-full liquid-glass-pill px-2.5 py-1 font-mono text-xs font-bold text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => updateBpm(bpm - 1)}
                  aria-label="Decrease BPM by 1"
                  className="rounded-full liquid-glass-pill p-1.5 text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateBpm(bpm + 1)}
                  aria-label="Increase BPM by 1"
                  className="rounded-full liquid-glass-pill p-1.5 text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateBpm(bpm + 5)}
                  className="rounded-full liquid-glass-pill px-2.5 py-1 font-mono text-xs font-bold text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  +5
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TEMPO_PRESETS.map((preset) => {
                const active = Math.abs(bpm - preset.bpm) <= 2
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateBpm(preset.bpm)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-amber/20 border border-amber text-amber'
                        : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {preset.label} ({preset.bpm})
                  </button>
                )
              })}
            </div>
          </StudioCard>
        </div>
      </div>
    </div>
  )
}
