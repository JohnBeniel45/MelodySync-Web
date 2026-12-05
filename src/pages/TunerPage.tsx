import { AnimatePresence, motion, useMotionValue } from 'framer-motion'
import {
  AlertCircle,
  ChevronDown,
  Mic,
  MicOff,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playGuitarStringTone } from '../audio/chordSynth'
import {
  GUITAR_TUNING_PRESETS,
  scaleFrequencyForA4,
  WebPitchDetector,
} from '../audio/pitchDetector'
import { TunerDial, type TunerZone } from '../components/tuner/TunerDial'
import { StudioButton, StudioCard } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import type { PitchReading } from '../types/melodysync'
import { MOTION_SPRINGS } from '../utils/designTokens'

function classifyZone(cents: number): TunerZone {
  if (Math.abs(cents) <= 3) return 'in-tune'
  if (cents < -15) return 'very-flat'
  if (cents < -3) return 'slightly-flat'
  if (cents > 15) return 'very-sharp'
  return 'slightly-sharp'
}

function formatCents(cents: number): string {
  const signed = cents >= 0 ? `+${cents.toFixed(1)}` : cents.toFixed(1)
  return `${signed} cents`
}

export function TunerPage() {
  const { profile, updatePreferences } = useAuth()
  const { react } = useTunaBuddy()

  const referencePitchHz = profile?.reference_pitch_hz ?? 440
  const preciseMode = profile?.precise_needle_mode ?? false
  const hapticEnabled = profile?.haptic_feedback ?? true

  const [selectedTuningId, setSelectedTuningId] = useState<string>(GUITAR_TUNING_PRESETS[0].id)
  const [selectedStringIndex, setSelectedStringIndex] = useState<number>(0)
  const [isAutoDetect, setIsAutoDetect] = useState<boolean>(true)
  const [isListening, setIsListening] = useState<boolean>(false)
  const [hasSignal, setHasSignal] = useState<boolean>(false)
  const [tuningZone, setTuningZone] = useState<TunerZone>('in-tune')
  const [micError, setMicError] = useState<string | null>(null)
  const [isCalibOpen, setIsCalibOpen] = useState<boolean>(true)
  const [simCents, setSimCents] = useState<number>(0)

  const centsMotionValue = useMotionValue(0)
  const centsLabelRef = useRef<HTMLSpanElement | null>(null)
  const detectedFreqRef = useRef<HTMLSpanElement | null>(null)

  const detectorRef = useRef<WebPitchDetector | null>(null)
  const pluckTimerRef = useRef<number | null>(null)
  const lastZoneRef = useRef<TunerZone>('in-tune')
  const lastSignalRef = useRef<boolean>(false)
  const lastStringIdxRef = useRef<number>(0)
  const vibratedForTuneRef = useRef<boolean>(false)

  const activeTuning = useMemo(
    () =>
      GUITAR_TUNING_PRESETS.find((t) => t.id === selectedTuningId) ??
      GUITAR_TUNING_PRESETS[0],
    [selectedTuningId],
  )

  const activeString = activeTuning.strings[selectedStringIndex] ?? activeTuning.strings[0]
  const activeTargetFreqHz = useMemo(
    () => scaleFrequencyForA4(activeString.targetFrequency, referencePitchHz),
    [activeString.targetFrequency, referencePitchHz],
  )

  const updateReadoutDom = useCallback((cents: number, freqHz: number) => {
    if (centsLabelRef.current) {
      centsLabelRef.current.textContent = formatCents(cents)
    }
    if (detectedFreqRef.current) {
      detectedFreqRef.current.textContent = `${freqHz.toFixed(2)} Hz`
    }
  }, [])

  const applyZoneReaction = useCallback(
    (zone: TunerZone, stringDisplay: string, cents: number, allowFeedback: boolean) => {
      if (zone !== lastZoneRef.current) {
        lastZoneRef.current = zone
        setTuningZone(zone)

        if (zone === 'in-tune') {
          if (allowFeedback) {
            react('EXCITED', `${stringDisplay} is IN TUNE! Sounds crisp.`)
            if (hapticEnabled && !vibratedForTuneRef.current && 'vibrate' in navigator) {
              navigator.vibrate(45)
            }
            vibratedForTuneRef.current = true
          }
        } else {
          vibratedForTuneRef.current = false
          if (allowFeedback) {
            const rounded = Math.round(cents)
            const msg =
              zone === 'slightly-flat'
                ? `Slightly flat (${rounded}c) — tune ${stringDisplay} up`
                : zone === 'very-flat'
                  ? `Too flat (${rounded}c) — tighten ${stringDisplay} up`
                  : zone === 'slightly-sharp'
                    ? `Slightly sharp (+${rounded}c) — tune ${stringDisplay} down`
                    : `Too sharp (+${rounded}c) — loosen ${stringDisplay} down`
            react('FOCUSED', msg)
          }
        }
      }
    },
    [hapticEnabled, react],
  )

  const stopPluckSimulation = useCallback(() => {
    if (pluckTimerRef.current !== null) {
      window.clearInterval(pluckTimerRef.current)
      pluckTimerRef.current = null
    }
  }, [])

  // Instantiate WebPitchDetector once & clean up mic tracks on unmount
  useEffect(() => {
    const detector = new WebPitchDetector({
      referencePitchHz,
      autoDetect: isAutoDetect,
      selectedStringIndex,
      tuningStrings: activeTuning.strings,
      preciseMode,
    })
    detectorRef.current = detector

    return () => {
      stopPluckSimulation()
      detector.stop()
      detectorRef.current = null
    }
    // Only instantiate once on mount; live config updates happen below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep pitch detector config synced dynamically
  useEffect(() => {
    detectorRef.current?.updateConfig({
      referencePitchHz,
      autoDetect: isAutoDetect,
      selectedStringIndex,
      tuningStrings: activeTuning.strings,
      preciseMode,
    })
  }, [referencePitchHz, isAutoDetect, selectedStringIndex, activeTuning.strings, preciseMode])

  // Bind live frame handler cleanly
  useEffect(() => {
    const detector = detectorRef.current
    if (!detector) return

    detector.setCallbacks({
      onFrame: (reading: PitchReading) => {
        if (reading.hasSignal) {
          centsMotionValue.set(reading.centsDeviation)
          updateReadoutDom(reading.centsDeviation, reading.smoothedFrequencyHz)

          if (isAutoDetect && reading.targetStringIndex !== lastStringIdxRef.current) {
            lastStringIdxRef.current = reading.targetStringIndex
            setSelectedStringIndex(reading.targetStringIndex)
          }

          if (!lastSignalRef.current) {
            lastSignalRef.current = true
            setHasSignal(true)
          }

          const nextZone = classifyZone(reading.centsDeviation)
          applyZoneReaction(nextZone, reading.targetString.displayName, reading.centsDeviation, true)
        } else if (lastSignalRef.current) {
          lastSignalRef.current = false
          setHasSignal(false)
        }
      },
      onError: (_code, message) => {
        setIsListening(false)
        setHasSignal(false)
        lastSignalRef.current = false
        setMicError(message)
        react('CHILL', 'No mic? Tap any string peg to hear its reference tone!')
      },
    })
  }, [
    applyZoneReaction,
    centsMotionValue,
    isAutoDetect,
    react,
    updateReadoutDom,
  ])

  const handleToggleMic = async () => {
    const detector = detectorRef.current
    if (!detector) return

    if (isListening) {
      detector.stop()
      setIsListening(false)
      setHasSignal(false)
      lastSignalRef.current = false
      centsMotionValue.set(0)
      setSimCents(0)
      updateReadoutDom(0, activeTargetFreqHz)
      applyZoneReaction('in-tune', activeString.displayName, 0, false)
      react('CHILL', 'Mic paused. Tap any string to hear its tone!')
      return
    }

    stopPluckSimulation()
    setMicError(null)
    const started = await detector.start()
    if (started) {
      setIsListening(true)
      react('EXCITED', 'Mic active! Pluck a string and watch the needle lock.')
    }
  }

  const runPluckSimulation = useCallback(
    (targetStringDisplay: string, targetHz: number) => {
      stopPluckSimulation()
      const startDeviation = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 16)
      let current = startDeviation
      let step = 0

      centsMotionValue.set(current)
      setSimCents(Number(current.toFixed(1)))
      updateReadoutDom(current, targetHz * Math.pow(2, current / 1200))
      applyZoneReaction(classifyZone(current), targetStringDisplay, current, false)

      pluckTimerRef.current = window.setInterval(() => {
        step += 1
        current += (0 - current) * 0.34
        if (step >= 10 || Math.abs(current) < 0.25) {
          stopPluckSimulation()
          centsMotionValue.set(0)
          setSimCents(0)
          updateReadoutDom(0, targetHz)
          applyZoneReaction('in-tune', targetStringDisplay, 0, true)
          return
        }
        centsMotionValue.set(current)
        setSimCents(Number(current.toFixed(1)))
        updateReadoutDom(current, targetHz * Math.pow(2, current / 1200))
        applyZoneReaction(classifyZone(current), targetStringDisplay, current, false)
      }, 95)
    },
    [applyZoneReaction, centsMotionValue, stopPluckSimulation, updateReadoutDom],
  )

  const handleSelectPeg = (index: number) => {
    const str = activeTuning.strings[index]
    if (!str) return
    const scaledHz = scaleFrequencyForA4(str.targetFrequency, referencePitchHz)
    lastStringIdxRef.current = index
    setSelectedStringIndex(index)
    void playGuitarStringTone(scaledHz, 1.65)

    if (!isListening) {
      react('FOCUSED', `Playing ${str.displayName} (#${str.stringNumber}) reference tone...`)
      runPluckSimulation(str.displayName, scaledHz)
    } else {
      react('FOCUSED', `Target string ${str.displayName} (#${str.stringNumber})`)
    }
  }

  const handleSimulationSlider = (val: number) => {
    stopPluckSimulation()
    if (isListening) {
      detectorRef.current?.stop()
      setIsListening(false)
      setHasSignal(false)
      lastSignalRef.current = false
    }
    setSimCents(val)
    centsMotionValue.set(val)
    const simulatedHz = activeTargetFreqHz * Math.pow(2, val / 1200)
    updateReadoutDom(val, simulatedHz)
    applyZoneReaction(classifyZone(val), activeString.displayName, val, true)
  }

  // Sync display when target string or A4 calibration changes while idle
  useEffect(() => {
    if (!isListening && pluckTimerRef.current === null) {
      const hz = activeTargetFreqHz * Math.pow(2, simCents / 1200)
      updateReadoutDom(simCents, hz)
    }
  }, [activeTargetFreqHz, isListening, simCents, updateReadoutDom])

  return (
    <div className="space-y-5">
      {/* Studio Tuner Header + Mic Button */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[26px] font-bold tracking-[-0.5px] text-text-primary">
            Guitar Tuner
          </h2>
          <p className="text-xs text-text-secondary">
            A4 = {referencePitchHz} Hz • {activeTuning.shortLabel} • YIN Pitch Precision
          </p>
        </div>

        <StudioButton
          variant={isListening ? 'amber' : 'primary'}
          onClick={() => void handleToggleMic()}
          className={isListening ? 'ring-2 ring-amber/40 shadow-[0_0_24px_rgba(245,158,11,0.3)]' : ''}
        >
          {isListening ? (
            <>
              <Mic className="h-4 w-4 animate-pulse" />
              <span>Stop Tuner Mic</span>
            </>
          ) : (
            <>
              <MicOff className="h-4 w-4" />
              <span>Start Tuner Mic</span>
            </>
          )}
        </StudioButton>
      </header>

      {/* Graceful Permission / Hardware Error Alert */}
      <AnimatePresence>
        {micError && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-2xl bg-error/10 border border-error/35 px-4 py-3 flex items-start gap-2.5 text-xs text-error"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Microphone Unavailable</p>
              <p className="opacity-90 mt-0.5">{micError}</p>
            </div>
            <button
              type="button"
              onClick={() => setMicError(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Auto String Detect vs Manual String Lock Toggle (Framer layoutId) */}
      <div className="grid grid-cols-2 rounded-2xl bg-surface-elevated p-1 border border-rim">
        {(
          [
            [true, 'Auto String Detect'],
            [false, 'Manual String Lock'],
          ] as const
        ).map(([autoVal, label]) => {
          const selected = isAutoDetect === autoVal
          return (
            <button
              key={label}
              type="button"
              onClick={() => {
                setIsAutoDetect(autoVal)
                react(
                  'FOCUSED',
                  autoVal
                    ? 'Auto String Detect enabled—I’ll follow whichever string you pluck!'
                    : `Manual Lock active—focusing strictly on ${activeString.displayName}!`,
                )
              }}
              className={`relative rounded-xl py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                selected ? 'text-cta-text' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="tunerDetectModePill"
                  transition={MOTION_SPRINGS.liquidDock}
                  className="absolute inset-0 rounded-xl bg-cta-bg shadow-sm"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          )
        })}
      </div>

      {/* Main 60fps Canvas Gauge */}
      <TunerDial
        centsMotionValue={centsMotionValue}
        note={activeString.note}
        octave={activeString.octave}
        targetFrequencyHz={activeTargetFreqHz}
        initialDetectedFrequencyHz={activeTargetFreqHz}
        centsLabelRef={centsLabelRef}
        detectedFreqRef={detectedFreqRef}
        tuningZone={tuningZone}
        isListening={isListening}
        hasSignal={hasSignal}
        preciseMode={preciseMode}
        referencePitchHz={referencePitchHz}
      />

      {/* Alternate Tunings + 6 Interactive Tuning Pegs */}
      <StudioCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-text-primary">
              6 Strings • {activeTuning.shortLabel}
            </h3>
            <p className="text-[11px] text-text-muted">
              Tap any peg to lock &amp; hear its steel-string reference pitch
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber">
            <Volume2 className="h-3.5 w-3.5" />
            Click peg to pluck
          </span>
        </div>

        {/* Alternate Tuning Presets */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {GUITAR_TUNING_PRESETS.map((preset) => {
            const active = preset.id === selectedTuningId
            return (
              <motion.button
                key={preset.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={MOTION_SPRINGS.bouncyTap}
                onClick={() => {
                  stopPluckSimulation()
                  setSelectedTuningId(preset.id)
                  setSelectedStringIndex(0)
                  lastStringIdxRef.current = 0
                  react('FOCUSED', `Switched tuning to ${preset.shortLabel}`)
                }}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-cta-bg text-cta-text border-transparent'
                    : 'bg-surface-elevated border-rim text-text-secondary hover:text-text-primary'
                }`}
              >
                {preset.shortLabel}
              </motion.button>
            )
          })}
        </div>

        {/* 6 Interactive Tuning Peg Cards */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
          {activeTuning.strings.map((str, idx) => {
            const isSelected = selectedStringIndex === idx
            const scaledHz = scaleFrequencyForA4(str.targetFrequency, referencePitchHz)
            const gaugeWidthPx = (6 - idx) * 1.2 + 2

            return (
              <motion.button
                key={`${activeTuning.id}-${str.stringNumber}`}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.88 }}
                transition={MOTION_SPRINGS.bouncyTap}
                onClick={() => handleSelectPeg(idx)}
                className={`group flex flex-col items-center rounded-2xl border p-3 transition-colors cursor-pointer gpu-layer ${
                  isSelected
                    ? 'bg-cta-bg text-cta-text border-amber shadow-lg'
                    : 'studio-card-elevated text-text-primary hover:border-amber/45'
                }`}
              >
                <span className="text-base font-black leading-none">{str.displayName}</span>
                <span
                  className={`mt-1 text-[10px] font-bold ${
                    isSelected ? 'text-amber' : 'text-text-muted'
                  }`}
                >
                  #{str.stringNumber}
                </span>
                <span
                  className={`mt-1 font-mono text-[10px] ${
                    isSelected ? 'opacity-80' : 'text-text-secondary'
                  }`}
                >
                  {scaledHz.toFixed(1)} Hz
                </span>

                {/* Proportional String Gauge Wire */}
                <div className="mt-2.5 flex h-5 items-center justify-center">
                  <span
                    style={{ width: `${gaugeWidthPx}px` }}
                    className={`h-full rounded-full transition-colors ${
                      isSelected ? 'bg-amber' : 'bg-text-muted/35 group-hover:bg-amber/60'
                    }`}
                  />
                </div>
              </motion.button>
            )
          })}
        </div>
      </StudioCard>

      {/* Collapsible Pitch Simulation & Studio Calibration Card */}
      <StudioCard className="overflow-hidden">
        <button
          type="button"
          onClick={() => setIsCalibOpen((prev) => !prev)}
          className="w-full flex items-center justify-between p-5 text-left hover:bg-surface-elevated/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl studio-card-elevated flex items-center justify-center">
              <SlidersHorizontal className="h-4 w-4 text-amber" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                Pitch Simulation &amp; Studio Calibration
              </h3>
              <p className="text-xs text-text-secondary">
                A4 = {referencePitchHz} Hz • {preciseMode ? 'Precision' : 'Balanced'} Needle • Test
                Sweep
              </p>
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-text-muted transition-transform ${
              isCalibOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {isCalibOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 pt-1 border-t border-rim space-y-5">
                {/* Hands-Free Pitch Simulation Slider */}
                <div className="space-y-2 pt-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-text-primary">
                        Pitch Simulation Test Sweep
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Drag to test needle physics or click Simulate Pluck
                      </p>
                    </div>
                    <StudioButton
                      variant="secondary"
                      onClick={() => {
                        void playGuitarStringTone(activeTargetFreqHz, 1.65)
                        runPluckSimulation(activeString.displayName, activeTargetFreqHz)
                      }}
                      className="!px-3.5 !py-1.5 !text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-amber" />
                      <span>Simulate Pluck</span>
                    </StudioButton>
                  </div>

                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={0.5}
                    value={simCents}
                    onChange={(e) => handleSimulationSlider(Number(e.target.value))}
                    aria-label="Pitch simulation cents offset"
                    className="w-full accent-amber cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-medium">
                    <span className="text-error">-50c (Flat)</span>
                    <span className="text-live font-bold">0c (Perfect Lock)</span>
                    <span className="text-error">+50c (Sharp)</span>
                  </div>
                </div>

                {/* A4 Reference Pitch Calibration (432 - 444 Hz) */}
                <div className="pt-4 border-t border-rim space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-text-primary">
                        A4 Reference Pitch Calibration
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Synced to your profile ({referencePitchHz} Hz)
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[432, 440, 444].map((presetHz) => (
                        <button
                          key={presetHz}
                          type="button"
                          onClick={() =>
                            void updatePreferences({ reference_pitch_hz: presetHz })
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                            referencePitchHz === presetHz
                              ? 'bg-cta-bg text-cta-text border-transparent'
                              : 'bg-surface-elevated border-rim text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {presetHz} Hz
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="range"
                    min={432}
                    max={444}
                    step={1}
                    value={referencePitchHz}
                    onChange={(e) =>
                      void updatePreferences({ reference_pitch_hz: Number(e.target.value) })
                    }
                    aria-label="A4 Reference Pitch Hz"
                    className="w-full accent-amber cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-text-muted">
                    <span>432 Hz</span>
                    <span className="text-amber font-bold">{referencePitchHz} Hz</span>
                    <span>444 Hz</span>
                  </div>
                </div>

                {/* Precision Needle Mode Toggle */}
                <div className="pt-4 border-t border-rim flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-text-primary">
                      Precision Needle Mode
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      Ultra-responsive YIN tracking &amp; faster spring stiffness
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preciseMode}
                    onClick={() =>
                      void updatePreferences({ precise_needle_mode: !preciseMode })
                    }
                    className={`relative h-7 w-13 rounded-full border p-1 transition-colors cursor-pointer ${
                      preciseMode ? 'bg-live border-live/60' : 'bg-surface-elevated border-rim'
                    }`}
                  >
                    <motion.span
                      layout
                      transition={MOTION_SPRINGS.liquidDock}
                      className={`block h-5 w-5 rounded-full bg-white shadow-sm ${
                        preciseMode ? 'ml-auto' : 'mr-auto'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </StudioCard>
    </div>
  )
}
