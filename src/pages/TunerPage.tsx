import { useMotionValue } from 'framer-motion'
import {
  AlertTriangle,
  Crosshair,
  Mic,
  MicOff,
  Sliders,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playGuitarStringTone } from '../audio/chordSynth'
import {
  GUITAR_TUNING_PRESETS,
  WebPitchDetector,
  scaleFrequencyForA4,
} from '../audio/pitchDetector'
import { TunerDial } from '../components/tuner/TunerDial'
import type { TuningZone } from '../components/tuner/TunerDial'
import { StudioCard } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import type { GuitarStandardString } from '../types/melodysync'

const CALIBRATION_PRESETS = [432, 436, 440, 442, 444] as const

export function TunerPage() {
  const { profile, updatePreferences } = useAuth()
  const { showToast } = useToast()
  const { react } = useTunaBuddy()

  const referencePitchHz = profile?.reference_pitch_hz ?? 440
  const preciseMode = profile?.precise_needle_mode ?? false

  const [presetId, setPresetId] = useState<string>(GUITAR_TUNING_PRESETS[0].id)
  const [autoDetect, setAutoDetect] = useState(true)
  const [selectedStringIdx, setSelectedStringIdx] = useState(0)
  const [isListening, setIsListening] = useState(false)
  const [hasSignal, setHasSignal] = useState(false)
  const [micError, setMicError] = useState<string | null>(null)
  const [simulatedCents, setSimulatedCents] = useState(0)
  const [tuningZone, setTuningZone] = useState<TuningZone>('idle')

  const [displayNote, setDisplayNote] = useState({
    note: 'E',
    octave: 2,
    targetHz: 82.41,
  })

  const activePreset = useMemo(
    () =>
      GUITAR_TUNING_PRESETS.find((p) => p.id === presetId) ??
      GUITAR_TUNING_PRESETS[0],
    [presetId],
  )

  const centsMotionValue = useMotionValue(0)
  const centsLabelRef = useRef<HTMLSpanElement | null>(null)
  const detectedFreqRef = useRef<HTMLSpanElement | null>(null)
  const detectorRef = useRef<WebPitchDetector | null>(null)
  const lastInTuneToastRef = useRef(0)
  const lastPitchZoneCoachRef = useRef<TuningZone>('idle')

  const toleranceCents = preciseMode ? 2 : 3

  const syncManualStringReadout = useCallback(
    (strings: GuitarStandardString[], idx: number, centsOffset: number) => {
      const targetString = strings[idx] ?? strings[0]
      const scaledTarget = scaleFrequencyForA4(
        targetString.targetFrequency,
        referencePitchHz,
      )
      const simFreq = scaledTarget * Math.pow(2, centsOffset / 1200)

      setDisplayNote({
        note: targetString.note,
        octave: targetString.octave,
        targetHz: Number(scaledTarget.toFixed(2)),
      })

      centsMotionValue.set(centsOffset)
      if (centsLabelRef.current) {
        const signed =
          centsOffset >= 0
            ? `+${centsOffset.toFixed(1)} cents`
            : `${centsOffset.toFixed(1)} cents`
        centsLabelRef.current.textContent = signed
      }
      if (detectedFreqRef.current) {
        detectedFreqRef.current.textContent = `${simFreq.toFixed(2)} Hz`
      }

      if (Math.abs(centsOffset) <= toleranceCents) {
        setTuningZone('in_tune')
        if (lastPitchZoneCoachRef.current !== 'in_tune') {
          lastPitchZoneCoachRef.current = 'in_tune'
          react('CHEER', `Locked ${targetString.displayName} in tune! Perfect pitch!`)
        }
      } else if (centsOffset < 0) {
        setTuningZone('flat')
        if (
          Math.abs(centsOffset) < 12 &&
          Date.now() - lastInTuneToastRef.current > 2400
        ) {
          lastInTuneToastRef.current = Date.now()
          react('FOCUSED', 'Almost there — ease gently up to 0c!')
        } else if (lastPitchZoneCoachRef.current !== 'flat' && Math.abs(centsOffset) >= 12) {
          lastPitchZoneCoachRef.current = 'flat'
          react('FOCUSED', 'Too flat — tune up ↑')
        }
      } else {
        setTuningZone('sharp')
        if (
          Math.abs(centsOffset) < 12 &&
          Date.now() - lastInTuneToastRef.current > 2400
        ) {
          lastInTuneToastRef.current = Date.now()
          react('FOCUSED', 'Almost there — ease gently down to 0c!')
        } else if (lastPitchZoneCoachRef.current !== 'sharp' && Math.abs(centsOffset) >= 12) {
          lastPitchZoneCoachRef.current = 'sharp'
          react('FOCUSED', 'Too sharp — tune down ↓')
        }
      }
    },
    [centsMotionValue, react, referencePitchHz, toleranceCents],
  )

  // Keep detector config synchronized
  useEffect(() => {
    detectorRef.current?.updateConfig({
      referencePitchHz,
      autoDetect,
      selectedStringIndex: selectedStringIdx,
      tuningStrings: activePreset.strings,
      preciseMode,
    })
  }, [activePreset.strings, autoDetect, preciseMode, referencePitchHz, selectedStringIdx])

  // Clean unmount teardown of mic stream & rAF loop
  useEffect(() => {
    return () => {
      detectorRef.current?.stop()
      detectorRef.current = null
    }
  }, [])

  const handleToggleMic = useCallback(async () => {
    if (isListening) {
      detectorRef.current?.stop()
      setIsListening(false)
      setHasSignal(false)
      setTuningZone('idle')
      centsMotionValue.set(0)
      return
    }

    setMicError(null)
    if (!detectorRef.current) {
      detectorRef.current = new WebPitchDetector({
        referencePitchHz,
        autoDetect,
        selectedStringIndex: selectedStringIdx,
        tuningStrings: activePreset.strings,
        preciseMode,
        onFrame: (reading) => {
          const clampedCents = Math.max(-50, Math.min(50, reading.centsDeviation))
          centsMotionValue.set(clampedCents)

          if (centsLabelRef.current) {
            const sign = clampedCents >= 0 ? '+' : ''
            centsLabelRef.current.textContent = reading.hasSignal
              ? `${sign}${clampedCents.toFixed(1)} cents`
              : '±0.0 cents'
          }

          if (detectedFreqRef.current) {
            const hz =
              reading.hasSignal && reading.smoothedFrequencyHz > 0
                ? reading.smoothedFrequencyHz
                : reading.targetFrequencyHz
            detectedFreqRef.current.textContent = `${hz.toFixed(2)} Hz`
          }

          setHasSignal(reading.hasSignal)

          if (!reading.hasSignal) {
            setTuningZone('idle')
            return
          }

          setSelectedStringIdx(reading.targetStringIndex)
          setDisplayNote({
            note: reading.targetString.note,
            octave: reading.targetString.octave,
            targetHz: Number(reading.targetFrequencyHz.toFixed(2)),
          })

          if (reading.isInTune) {
            setTuningZone('in_tune')
            const now = Date.now()
            if (lastPitchZoneCoachRef.current !== 'in_tune' || now - lastInTuneToastRef.current > 4200) {
              lastInTuneToastRef.current = now
              lastPitchZoneCoachRef.current = 'in_tune'
              react('CHEER', `Locked ${reading.targetString.displayName} in tune! Perfect pitch!`)
            }
          } else {
            const nextZone = clampedCents < 0 ? 'flat' : 'sharp'
            setTuningZone(nextZone)
            const now = Date.now()
            if (now - lastInTuneToastRef.current > 2600) {
              lastInTuneToastRef.current = now
              lastPitchZoneCoachRef.current = nextZone
              if (Math.abs(clampedCents) < 12) {
                react('FOCUSED', 'Almost there — ease gently to 0c!')
              } else {
                react(
                  'FOCUSED',
                  nextZone === 'flat'
                    ? 'Too flat — tune up ↑'
                    : 'Too sharp — tune down ↓',
                )
              }
            }
          }
        },
        onError: (_code, message) => {
          setMicError(message)
          setIsListening(false)
          showToast(message, 'error')
        },
      })
    }

    const ok = await detectorRef.current.start()
    if (ok) {
      setIsListening(true)
      setHasSignal(false)
      setTuningZone('idle')
      react('FOCUSED', 'Microphone listening—pluck any string cleanly.')
    }
  }, [
    activePreset.strings,
    autoDetect,
    centsMotionValue,
    isListening,
    preciseMode,
    react,
    referencePitchHz,
    selectedStringIdx,
    showToast,
  ])

  const handleSelectPeg = useCallback(
    (idx: number) => {
      const target = activePreset.strings[idx]
      if (!target) return
      const scaledHz = scaleFrequencyForA4(
        target.targetFrequency,
        referencePitchHz,
      )
      setAutoDetect(false)
      setSelectedStringIdx(idx)
      setSimulatedCents(0)
      syncManualStringReadout(activePreset.strings, idx, 0)
      void playGuitarStringTone(scaledHz, 2.1)
    },
    [activePreset.strings, referencePitchHz, syncManualStringReadout],
  )

  const handleSelectPreset = useCallback(
    (nextId: string) => {
      const preset =
        GUITAR_TUNING_PRESETS.find((p) => p.id === nextId) ??
        GUITAR_TUNING_PRESETS[0]
      setPresetId(preset.id)
      setSelectedStringIdx(0)
      setSimulatedCents(0)
      syncManualStringReadout(preset.strings, 0, 0)
    },
    [syncManualStringReadout],
  )

  const handleCalibrationChange = useCallback(
    (hz: number) => {
      void updatePreferences({ reference_pitch_hz: hz })
      const target = activePreset.strings[selectedStringIdx] ?? activePreset.strings[0]
      const scaledTarget = scaleFrequencyForA4(target.targetFrequency, hz)
      setDisplayNote({
        note: target.note,
        octave: target.octave,
        targetHz: Number(scaledTarget.toFixed(2)),
      })
      showToast(`A4 calibration set to ${hz} Hz`, 'info')
    },
    [activePreset.strings, selectedStringIdx, showToast, updatePreferences],
  )

  const handleSimulationSlider = useCallback(
    (nextCents: number) => {
      setSimulatedCents(nextCents)
      syncManualStringReadout(activePreset.strings, selectedStringIdx, nextCents)
    },
    [activePreset.strings, selectedStringIdx, syncManualStringReadout],
  )

  const activeString =
    activePreset.strings[selectedStringIdx] ?? activePreset.strings[0]
  const currentTargetHz = Number(
    scaleFrequencyForA4(activeString.targetFrequency, referencePitchHz).toFixed(2),
  )

  return (
    <div className="space-y-3">
      {/* Compact Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Guitar Tuner
          </h1>
          <p className="text-xs text-text-muted">
            {activePreset.shortLabel} • A4 = {referencePitchHz} Hz
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Auto / Manual Toggle */}
          <div className="inline-flex rounded-full liquid-glass-pill p-1">
            <button
              type="button"
              onClick={() => setAutoDetect(true)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                autoDetect
                  ? 'bg-amber text-[#09090B] shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Auto Detect
            </button>
            <button
              type="button"
              onClick={() => setAutoDetect(false)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                !autoDetect
                  ? 'bg-amber text-[#09090B] shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Manual Lock
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleMic()}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition shadow-md cursor-pointer ${
              isListening
                ? 'bg-rose-500 text-white hover:brightness-105'
                : 'bg-text-primary text-canvas hover:brightness-110'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-4 w-4" />
                Stop Mic
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                Start Mic
              </>
            )}
          </button>
        </div>
      </div>

      {micError && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500 font-medium">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{micError}</span>
        </div>
      )}

      {/* Zero-Scroll Desktop Cockpit Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Precision Needle Dial */}
        <StudioCard
          elevated
          className="lg:col-span-6 p-4 sm:p-5 flex flex-col justify-between"
        >
          <TunerDial
            centsMotionValue={centsMotionValue}
            note={isListening ? displayNote.note : activeString.note}
            octave={isListening ? displayNote.octave : activeString.octave}
            targetFrequencyHz={
              isListening ? displayNote.targetHz : currentTargetHz
            }
            initialDetectedFrequencyHz={currentTargetHz}
            centsLabelRef={centsLabelRef}
            detectedFreqRef={detectedFreqRef}
            tuningZone={tuningZone}
            isListening={isListening}
            hasSignal={hasSignal || !isListening}
            preciseMode={preciseMode}
            referencePitchHz={referencePitchHz}
          />

          {/* Compact Needle Simulation Slider when Mic is Idle */}
          {!isListening && (
            <div className="mt-3 pt-3 border-t border-glass-border space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-text-secondary">
                <span className="flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-amber" />
                  Needle Test Sweep
                </span>
                <button
                  type="button"
                  onClick={() => handleSimulationSlider(0)}
                  className="text-amber hover:underline cursor-pointer"
                >
                  Center (0¢)
                </button>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                step={0.5}
                value={simulatedCents}
                onChange={(e) => handleSimulationSlider(Number(e.target.value))}
                aria-label="Simulate tuner needle cents offset"
                className="w-full accent-amber cursor-pointer"
              />
            </div>
          )}
        </StudioCard>

        {/* Right: Tuning Presets, String Pegs & Calibration */}
        <div className="lg:col-span-6 flex flex-col gap-3.5">
          {/* Tuning Preset Strip */}
          <StudioCard className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Tuning Preset
              </span>
              <span className="text-[11px] font-medium text-text-secondary">
                Tap peg for reference tone
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GUITAR_TUNING_PRESETS.map((preset) => {
                const active = preset.id === activePreset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-amber text-[#09090B] shadow-sm'
                        : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                )
              })}
            </div>
          </StudioCard>

          {/* 6 Interactive Reference String Pegs */}
          <StudioCard className="p-4 space-y-2.5">
            <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">
              String Reference Pegs
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {activePreset.strings.map((str, idx) => {
                const isSelected = selectedStringIdx === idx
                const scaledHz = scaleFrequencyForA4(
                  str.targetFrequency,
                  referencePitchHz,
                )
                return (
                  <button
                    key={`${activePreset.id}-${str.stringNumber}`}
                    type="button"
                    onClick={() => handleSelectPeg(idx)}
                    className={`flex items-center justify-between rounded-2xl px-3 py-2.5 border transition text-left cursor-pointer ${
                      isSelected
                        ? 'bg-amber/15 border-amber/50 text-text-primary shadow-sm'
                        : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <div>
                      <span className="block text-[10px] font-semibold text-text-muted">
                        Str {str.stringNumber}
                      </span>
                      <span className="font-display text-base font-bold text-text-primary">
                        {str.displayName}
                      </span>
                    </div>
                    <div className="text-right">
                      <Volume2
                        className={`ml-auto h-3.5 w-3.5 ${
                          isSelected ? 'text-amber' : 'text-text-muted'
                        }`}
                      />
                      <span className="block font-mono text-[10px] text-text-muted mt-0.5">
                        {scaledHz.toFixed(1)}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </StudioCard>

          {/* A4 Calibration & Precision Needle Card */}
          <StudioCard className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                A4 Concert Pitch
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CALIBRATION_PRESETS.map((hz) => {
                  const active = referencePitchHz === hz
                  return (
                    <button
                      key={hz}
                      type="button"
                      onClick={() => handleCalibrationChange(hz)}
                      className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-amber text-[#09090B]'
                          : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {hz}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-glass-border">
              <div className="flex items-center gap-2">
                <Crosshair className="h-4 w-4 text-amber" />
                <div>
                  <span className="block text-xs font-semibold text-text-primary">
                    Studio Precision Lock (±2¢)
                  </span>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preciseMode}
                onClick={() => {
                  void updatePreferences({ precise_needle_mode: !preciseMode })
                }}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  preciseMode ? 'bg-emerald-500' : 'bg-surface-hover border border-glass-border'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    preciseMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </StudioCard>
        </div>
      </div>
    </div>
  )
}
