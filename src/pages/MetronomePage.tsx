import { AnimatePresence, motion } from 'framer-motion'
import { Hand, Minus, Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  clampBpm,
  MAX_METRONOME_BPM,
  MetronomeClock,
  MIN_METRONOME_BPM,
  playMetronomeTickSound,
  STANDARD_TIME_SIGNATURES,
  TapTempoTracker,
} from '../audio/metronomeClock'
import { RotaryDial } from '../components/metronome/RotaryDial'
import { StudioButton, StudioCard, StudioPill } from '../components/ui/StudioPrimitives'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import type { MetronomeBeatEvent, TimeSignature } from '../types/melodysync'
import { MOTION_SPRINGS } from '../utils/designTokens'

function getTempoMarking(bpm: number): string {
  if (bpm < 60) return 'Largo'
  if (bpm < 66) return 'Larghetto'
  if (bpm < 76) return 'Adagio'
  if (bpm < 108) return 'Andante'
  if (bpm < 120) return 'Moderato'
  if (bpm < 156) return 'Allegro'
  if (bpm < 176) return 'Vivace'
  return 'Presto'
}

export function MetronomePage() {
  const { react } = useTunaBuddy()

  const [bpm, setBpm] = useState<number>(120)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [timeSignature, setTimeSignature] = useState<TimeSignature>(
    STANDARD_TIME_SIGNATURES[3], // 4/4
  )
  const [currentBeat, setCurrentBeat] = useState<number>(0)
  const [isAccentBeat, setIsAccentBeat] = useState<boolean>(true)
  const [beatPulseNonce, setBeatPulseNonce] = useState<number>(0)
  const [tapHint, setTapHint] = useState<string>('Tap 3x to set BPM')

  const clockRef = useRef<MetronomeClock | null>(null)
  const tapTrackerRef = useRef<TapTempoTracker>(new TapTempoTracker())

  const handleBeatEvent = useCallback((event: MetronomeBeatEvent) => {
    setCurrentBeat(event.beatIndex)
    setIsAccentBeat(event.isAccent)
    setBeatPulseNonce((prev) => prev + 1)
  }, [])

  // Initialize MetronomeClock once and tear down cleanly on unmount
  useEffect(() => {
    const clock = new MetronomeClock({
      bpm: 120,
      timeSignature: STANDARD_TIME_SIGNATURES[3],
      onBeat: handleBeatEvent,
    })
    clockRef.current = clock

    return () => {
      clock.stop()
      clockRef.current = null
    }
  }, [handleBeatEvent])

  // Sync live BPM & Time Signature updates to the lookahead scheduler
  useEffect(() => {
    clockRef.current?.setBpm(bpm)
  }, [bpm])

  useEffect(() => {
    clockRef.current?.setTimeSignature(timeSignature)
  }, [timeSignature])

  const handleTogglePlay = useCallback(async () => {
    const clock = clockRef.current
    if (!clock) return

    if (isPlaying) {
      clock.stop()
      setIsPlaying(false)
      setCurrentBeat(0)
      react('CHILL', 'Click paused—clean practice rep!')
    } else {
      await clock.start()
      setIsPlaying(true)
      react('EXCITED', `Grooving at ${bpm} BPM in ${timeSignature.label}!`)
    }
  }, [bpm, isPlaying, react, timeSignature.label])

  const updateBpm = useCallback((next: number) => {
    setBpm(clampBpm(next))
  }, [])

  const handleTapTempo = useCallback(() => {
    const result = tapTrackerRef.current.registerTap()
    void playMetronomeTickSound(false)
    setBeatPulseNonce((prev) => prev + 1)

    if (result.bpm !== null) {
      setBpm(result.bpm)
      setTapHint(`Locked ${result.bpm} BPM`)
      react('EXCITED', `Locked tap tempo to ${result.bpm} BPM!`)
    } else {
      setTapHint(`Keep tapping (${result.tapCount}/3)...`)
      react('FOCUSED', `Keep tapping (${result.tapCount}/3) to set your tempo...`)
    }
  }, [react])

  const tempoMarking = useMemo(() => getTempoMarking(bpm), [bpm])

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[26px] font-bold tracking-[-0.5px] text-text-primary">
            Metronome
          </h2>
          <p className="text-xs text-text-secondary">
            Sample-Accurate Lookahead Clock • 85-Tick Rotary Dial
          </p>
        </div>

        <StudioPill tone="amber">
          {tempoMarking} • {timeSignature.label}
        </StudioPill>
      </header>

      {/* Main Rotary Dial & BPM Stage */}
      <StudioCard className="p-5 sm:p-7 flex flex-col items-center">
        {/* BPM Step Controls */}
        <div className="flex items-center justify-center gap-3 sm:gap-5">
          <StudioButton
            variant="secondary"
            onClick={() => updateBpm(bpm - 5)}
            disabled={bpm <= MIN_METRONOME_BPM}
            className="!px-3 !py-2 !text-xs"
          >
            -5
          </StudioButton>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={() => updateBpm(bpm - 1)}
            disabled={bpm <= MIN_METRONOME_BPM}
            aria-label="Decrease BPM by 1"
            className="h-11 w-11 rounded-full studio-card-elevated flex items-center justify-center text-text-primary hover:border-amber/50 cursor-pointer disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </motion.button>

          <div className="min-w-[118px] text-center">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={bpm}
                initial={{ scale: 0.88, opacity: 0.45 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={MOTION_SPRINGS.bouncyTap}
                className="text-5xl sm:text-6xl font-black tracking-tight text-text-primary tabular-nums leading-none"
              >
                {bpm}
              </motion.p>
            </AnimatePresence>
            <p className="mt-1 text-xs font-medium text-text-secondary">
              BPM • <span className="text-amber font-semibold">{tempoMarking}</span>
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={() => updateBpm(bpm + 1)}
            disabled={bpm >= MAX_METRONOME_BPM}
            aria-label="Increase BPM by 1"
            className="h-11 w-11 rounded-full studio-card-elevated flex items-center justify-center text-text-primary hover:border-amber/50 cursor-pointer disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </motion.button>

          <StudioButton
            variant="secondary"
            onClick={() => updateBpm(bpm + 5)}
            disabled={bpm >= MAX_METRONOME_BPM}
            className="!px-3 !py-2 !text-xs"
          >
            +5
          </StudioButton>
        </div>

        {/* 85-Tick Interactive Rotary Drag Dial */}
        <div className="my-3">
          <RotaryDial
            bpm={bpm}
            onBpmChange={updateBpm}
            isPlaying={isPlaying}
            isAccentBeat={isAccentBeat}
            beatPulseNonce={beatPulseNonce}
            onTogglePlay={() => void handleTogglePlay()}
            onTapTempo={handleTapTempo}
          />
        </div>

        <p className="text-[11px] text-text-muted mb-4">
          Drag the outer ring or scroll mouse wheel (Shift + scroll for ±5 BPM)
        </p>

        {/* Beat LED Indicator Pill */}
        <div className="inline-flex flex-wrap items-center justify-center gap-2.5 rounded-2xl studio-card-elevated px-5 py-3">
          {Array.from({ length: timeSignature.beatsPerBar }, (_, idx) => {
            const isCurrent = isPlaying && currentBeat === idx
            const isDownbeat = idx === 0
            return (
              <motion.span
                key={`led-${timeSignature.label}-${idx}`}
                animate={{
                  scale: isCurrent ? 1.42 : 1,
                }}
                transition={MOTION_SPRINGS.beatPulse}
                className={`h-3 w-3 rounded-full transition-colors gpu-layer ${
                  isCurrent && isDownbeat
                    ? 'bg-amber shadow-[0_0_16px_rgba(245,158,11,0.85)]'
                    : isCurrent
                      ? 'bg-text-primary shadow-[0_0_12px_rgba(255,255,255,0.55)]'
                      : isDownbeat
                        ? 'bg-amber/35'
                        : 'bg-text-muted/30'
                }`}
              />
            )
          })}
        </div>
      </StudioCard>

      {/* Tap Tempo Pad + 11 Time Signatures Selector */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <StudioCard className="md:col-span-5 p-5 flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-text-primary">Tap Tempo Pad</h3>
            <p className="text-xs text-text-secondary mt-0.5">{tapHint}</p>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.92 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={handleTapTempo}
            className="w-full rounded-2xl studio-card-elevated border border-amber/35 py-4 px-4 flex items-center justify-center gap-2.5 text-sm font-bold text-text-primary hover:border-amber cursor-pointer gpu-layer"
          >
            <Hand className="h-4 w-4 text-amber" />
            <span>Tap Rhythm Here</span>
          </motion.button>
        </StudioCard>

        <StudioCard className="md:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">
              Time Signature ({timeSignature.label})
            </h3>
            <span className="text-[11px] text-text-muted">11 Studio Meters</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {STANDARD_TIME_SIGNATURES.map((sig) => {
              const selected = sig.label === timeSignature.label
              return (
                <button
                  key={sig.label}
                  type="button"
                  onClick={() => {
                    setTimeSignature(sig)
                    setCurrentBeat(0)
                    react('FOCUSED', `Switched to ${sig.label} time signature!`)
                  }}
                  className={`relative rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'text-cta-text'
                      : 'bg-surface-elevated border border-rim text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="timeSigPill"
                      transition={MOTION_SPRINGS.liquidDock}
                      className="absolute inset-0 rounded-xl bg-cta-bg shadow-sm"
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
  )
}
