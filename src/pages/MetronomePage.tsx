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

export function MetronomePage() {
  const { react } = useTunaBuddy()

  const [bpm, setBpm] = useState(112)
  const [timeSignature, setTimeSignature] = useState<TimeSignature>(
    STANDARD_TIME_SIGNATURES[0],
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
      timeSignature: STANDARD_TIME_SIGNATURES[0],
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

  const updateBpm = useCallback(
    (nextRaw: number) => {
      const clamped = clampBpm(nextRaw)
      setBpm(clamped)
      clockRef.current?.setBpm(clamped)
      if (isPlaying) {
        react('FOCUSED', `Grooving at ${clamped} BPM in ${timeSignature.label}!`)
      }
    },
    [isPlaying, react, timeSignature.label],
  )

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
      react('FOCUSED', `Grooving at ${bpm} BPM in ${timeSignature.label}!`)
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

  const handleChangeTimeSig = useCallback(
    (sig: TimeSignature) => {
      setTimeSignature(sig)
      setActiveBeatIdx(0)
      clockRef.current?.setTimeSignature(sig)
      react('HAPPY', `Switched to ${sig.label} time at ${bpm} BPM.`)
    },
    [bpm, react],
  )

  // Keyboard shortcuts: Space to start/stop, Arrow keys to step BPM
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
        {/* Left: Rotary Tempo Dial + Fine -1 / +1 Controls */}
        <StudioCard
          elevated
          className="lg:col-span-6 p-4 sm:p-5 flex flex-col items-center justify-center gap-3"
        >
          <div className="flex items-center justify-center gap-3 sm:gap-5 w-full">
            <motion.button
              type="button"
              onClick={() => updateBpm(bpm - 1)}
              whileTap={{ scale: 0.9 }}
              transition={MOTION_SPRINGS.bouncyTap}
              aria-label="Decrease BPM by 1"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full liquid-glass-pill text-text-primary hover:bg-surface-hover shadow-sm cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </motion.button>

            <RotaryDial
              bpm={bpm}
              onBpmChange={updateBpm}
              isPlaying={isPlaying}
              isAccentBeat={isAccentBeat}
              beatPulseNonce={beatPulseNonce}
              onTogglePlay={() => void handleTogglePlay()}
              onTapTempo={handleTapTempo}
            />

            <motion.button
              type="button"
              onClick={() => updateBpm(bpm + 1)}
              whileTap={{ scale: 0.9 }}
              transition={MOTION_SPRINGS.bouncyTap}
              aria-label="Increase BPM by 1"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full liquid-glass-pill text-text-primary hover:bg-surface-hover shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </motion.button>
          </div>
        </StudioCard>

        {/* Right: Beat Pulse Visualizer + Complete 11-Signature Selector */}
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

            <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
              {Array.from(
                { length: timeSignature.beatsPerBar },
                (_, idx) => {
                  const isCurrent = isPlaying && activeBeatIdx === idx
                  const isOne = idx === 0
                  return (
                    <motion.div
                      key={idx}
                      animate={
                        isCurrent ? { scale: [1.28, 1.06] } : { scale: 1 }
                      }
                      transition={MOTION_SPRINGS.beatPulse}
                      className={`flex items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                        isOne ? 'h-10 w-10' : 'h-8 w-8'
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

          {/* Complete 11-Option Time Signature Selector with Spring layoutId */}
          <StudioCard className="p-4 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Time Signature
              </span>
              <span className="font-mono text-xs font-semibold text-amber">
                {timeSignature.label}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-4 gap-2">
              {STANDARD_TIME_SIGNATURES.map((sig) => {
                const active = sig.label === timeSignature.label
                return (
                  <button
                    key={sig.label}
                    type="button"
                    onClick={() => handleChangeTimeSig(sig)}
                    className={`relative rounded-2xl py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'text-[#09090B]'
                        : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="metronome-timesig-pill"
                        transition={MOTION_SPRINGS.liquidDock}
                        className="absolute inset-0 rounded-2xl bg-amber shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{sig.label}</span>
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
