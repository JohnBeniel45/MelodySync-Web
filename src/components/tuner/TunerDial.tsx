import { motion, useSpring, type MotionValue } from 'framer-motion'
import { CheckCircle2, Radio } from 'lucide-react'
import { useEffect, useRef, type RefObject } from 'react'
import { useTheme } from '../../hooks/useTheme'
import { MOTION_SPRINGS } from '../../utils/designTokens'
import { StudioCard } from '../ui/StudioPrimitives'

export type TunerZone =
  | 'in-tune'
  | 'slightly-flat'
  | 'very-flat'
  | 'slightly-sharp'
  | 'very-sharp'

interface TunerDialProps {
  centsMotionValue: MotionValue<number>
  note: string
  octave: number
  targetFrequencyHz: number
  initialDetectedFrequencyHz: number
  centsLabelRef: RefObject<HTMLSpanElement | null>
  detectedFreqRef: RefObject<HTMLSpanElement | null>
  tuningZone: TunerZone
  isListening: boolean
  hasSignal: boolean
  preciseMode: boolean
  referencePitchHz: number
}

const ZONE_META: Record<
  TunerZone,
  {
    label: string
    badgeClass: string
    textClass: string
    cardGlowClass: string
  }
> = {
  'in-tune': {
    label: 'PERFECT PITCH • IN TUNE',
    badgeClass: 'bg-live/15 border-live/55 text-live shadow-[0_0_24px_rgba(52,211,153,0.22)]',
    textClass: 'text-live',
    cardGlowClass: 'ring-1 ring-live/35 shadow-[0_0_40px_-10px_rgba(52,211,153,0.28)]',
  },
  'slightly-flat': {
    label: 'SLIGHTLY FLAT • TUNE UP',
    badgeClass: 'bg-amber-soft border-amber/45 text-amber',
    textClass: 'text-amber',
    cardGlowClass: '',
  },
  'very-flat': {
    label: 'TOO FLAT • TUNE UP',
    badgeClass: 'bg-error/15 border-error/45 text-error',
    textClass: 'text-error',
    cardGlowClass: '',
  },
  'slightly-sharp': {
    label: 'SLIGHTLY SHARP • TUNE DOWN',
    badgeClass: 'bg-amber-soft border-amber/45 text-amber',
    textClass: 'text-amber',
    cardGlowClass: '',
  },
  'very-sharp': {
    label: 'TOO SHARP • TUNE DOWN',
    badgeClass: 'bg-error/15 border-error/45 text-error',
    textClass: 'text-error',
    cardGlowClass: '',
  },
}

export function TunerDial({
  centsMotionValue,
  note,
  octave,
  targetFrequencyHz,
  initialDetectedFrequencyHz,
  centsLabelRef,
  detectedFreqRef,
  tuningZone,
  isListening,
  hasSignal,
  preciseMode,
  referencePitchHz,
}: TunerDialProps) {
  const { isDark } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const springCents = useSpring(centsMotionValue, {
    stiffness: preciseMode ? 330 : 230,
    damping: preciseMode ? 24 : 21,
    mass: 0.72,
  })

  const isDarkRef = useRef(isDark)
  const zoneRef = useRef<TunerZone>(tuningZone)
  const signalActiveRef = useRef(hasSignal || !isListening)

  useEffect(() => {
    isDarkRef.current = isDark
  }, [isDark])

  useEffect(() => {
    zoneRef.current = tuningZone
  }, [tuningZone])

  useEffect(() => {
    signalActiveRef.current = hasSignal || !isListening
  }, [hasSignal, isListening])

  // 60fps Canvas gauge renderer driven directly by Framer MotionValue + rAF harmonic pulse
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let dpr = 1

    const updateCanvasSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rect = container.getBoundingClientRect()
      width = Math.max(260, Math.floor(rect.width))
      height = 196
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    updateCanvasSize()

    let rafId: number | null = null
    let pulsePhase = 0
    let lastMs = performance.now()

    const renderGauge = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000))
      lastMs = nowMs

      const dark = isDarkRef.current
      const rawCents = Math.max(-50, Math.min(50, springCents.get()))
      const inTune = Math.abs(rawCents) <= 3
      const activeZone = zoneRef.current

      ctx.clearRect(0, 0, width, height)

      const pivotX = width / 2
      const pivotY = height * 0.9
      const radius = Math.min(width * 0.42, height * 0.76)

      const startDeg = 220
      const endDeg = 320
      const toRad = (deg: number) => (deg * Math.PI) / 180

      const needleColor =
        activeZone === 'in-tune'
          ? dark
            ? '#34D399'
            : '#16A34A'
          : activeZone === 'very-flat' || activeZone === 'very-sharp'
            ? dark
              ? '#FB7185'
              : '#DC2626'
            : dark
              ? '#F59E0B'
              : '#D97706'

      const sweetColor = dark ? '#34D399' : '#16A34A'
      const trackColor = dark ? '#27272A' : '#E4E4E7'
      const majorTickColor = dark ? '#A1A1AA' : '#52525B'
      const minorTickColor = dark ? '#52525B' : '#A1A1AA'
      const pivotOuter = dark ? '#18181B' : '#F4F4F5'

      // 1. Expanding Emerald Harmonic Lock Pulse Rings when In-Tune
      if (inTune && signalActiveRef.current) {
        pulsePhase = (pulsePhase + dt * 0.95) % 1
        for (let ring = 0; ring < 2; ring++) {
          const p = (pulsePhase + ring * 0.5) % 1
          const eased = 1 - Math.pow(1 - p, 2)
          const ringR = 16 + eased * (radius * 0.65)
          const alpha = (1 - p) * (dark ? 0.34 : 0.24)
          ctx.beginPath()
          ctx.arc(pivotX, pivotY, ringR, toRad(startDeg), toRad(endDeg))
          ctx.strokeStyle = dark
            ? `rgba(52, 211, 153, ${alpha.toFixed(3)})`
            : `rgba(22, 163, 74, ${alpha.toFixed(3)})`
          ctx.lineWidth = 2.2
          ctx.lineCap = 'round'
          ctx.stroke()
        }
      }

      // 2. Base Arc Track (-50c to +50c across 100 degrees)
      ctx.beginPath()
      ctx.arc(pivotX, pivotY, radius, toRad(startDeg), toRad(endDeg))
      ctx.strokeStyle = trackColor
      ctx.lineWidth = 6
      ctx.lineCap = 'round'
      ctx.stroke()

      // 3. Active Deviation Arc Fill from 0c to Needle
      if (Math.abs(rawCents) > 0.4) {
        const currentAngle = 270 + (rawCents / 50) * 50
        const arcFrom = Math.min(270, currentAngle)
        const arcTo = Math.max(270, currentAngle)
        ctx.beginPath()
        ctx.arc(pivotX, pivotY, radius, toRad(arcFrom), toRad(arcTo))
        ctx.strokeStyle = needleColor
        ctx.globalAlpha = 0.45
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      // 4. Sweet Spot Arc (±3c)
      const sweetHalfDeg = (3 / 50) * 50
      ctx.beginPath()
      ctx.arc(
        pivotX,
        pivotY,
        radius,
        toRad(270 - sweetHalfDeg),
        toRad(270 + sweetHalfDeg),
      )
      ctx.strokeStyle = sweetColor
      ctx.lineWidth = 9
      ctx.lineCap = 'round'
      ctx.stroke()

      // 5. Scale Tick Marks (-50c to +50c step 5) & Labels
      ctx.font = '600 10px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'

      for (let centVal = -50; centVal <= 50; centVal += 5) {
        const frac = centVal / 50
        const deg = 270 + frac * 50
        const rad = toRad(deg)
        const isMajor = centVal % 10 === 0
        const isZero = centVal === 0

        const tickLen = isZero ? 22 : isMajor ? 14 : 8
        const outerR = radius + 12
        const innerR = outerR - tickLen

        const sx = pivotX + innerR * Math.cos(rad)
        const sy = pivotY + innerR * Math.sin(rad)
        const ex = pivotX + outerR * Math.cos(rad)
        const ey = pivotY + outerR * Math.sin(rad)

        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.strokeStyle = isZero ? sweetColor : isMajor ? majorTickColor : minorTickColor
        ctx.lineWidth = isZero ? 3.5 : isMajor ? 2 : 1.1
        ctx.lineCap = 'round'
        ctx.stroke()

        if (centVal === -50 || centVal === -25 || centVal === 0 || centVal === 25 || centVal === 50) {
          const labelR = outerR + 10
          const lx = pivotX + labelR * Math.cos(rad)
          const ly = pivotY + labelR * Math.sin(rad)
          ctx.fillStyle = isZero ? sweetColor : minorTickColor
          const label = centVal > 0 ? `+${centVal}` : `${centVal}`
          ctx.fillText(label, lx, ly)
        }
      }

      // 6. Tapered Studio Needle
      const needleDeg = 270 + (rawCents / 50) * 50
      const needleRad = toRad(needleDeg)
      const needleLen = radius * 0.93
      const tipX = pivotX + needleLen * Math.cos(needleRad)
      const tipY = pivotY + needleLen * Math.sin(needleRad)

      const perpRad = needleRad + Math.PI / 2
      const baseHalfWidth = 5.5
      const blx = pivotX + baseHalfWidth * Math.cos(perpRad)
      const bly = pivotY + baseHalfWidth * Math.sin(perpRad)
      const brx = pivotX - baseHalfWidth * Math.cos(perpRad)
      const bry = pivotY - baseHalfWidth * Math.sin(perpRad)

      const needleGrad = ctx.createLinearGradient(pivotX, pivotY, tipX, tipY)
      needleGrad.addColorStop(0, needleColor)
      needleGrad.addColorStop(1, needleColor)

      ctx.save()
      ctx.shadowColor = needleColor
      ctx.shadowBlur = inTune ? 16 : 8
      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(blx, bly)
      ctx.lineTo(brx, bry)
      ctx.closePath()
      ctx.fillStyle = needleGrad
      ctx.fill()
      ctx.restore()

      // 7. Dual-Circle Pivot Hub
      ctx.beginPath()
      ctx.arc(pivotX, pivotY, 15, 0, Math.PI * 2)
      ctx.fillStyle = pivotOuter
      ctx.fill()
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(pivotX, pivotY, 7.5, 0, Math.PI * 2)
      ctx.fillStyle = needleColor
      ctx.fill()

      const stillMoving = Math.abs(springCents.getVelocity()) > 0.05
      const shouldLoop = (inTune && signalActiveRef.current) || stillMoving
      if (shouldLoop && !document.hidden) {
        rafId = requestAnimationFrame(renderGauge)
      } else {
        rafId = null
      }
    }

    const scheduleFrame = () => {
      if (rafId === null && !document.hidden) {
        lastMs = performance.now()
        rafId = requestAnimationFrame(renderGauge)
      }
    }

    const unsubscribeSpring = springCents.on('change', scheduleFrame)

    const resizeObserver = new ResizeObserver(() => {
      updateCanvasSize()
      renderGauge(performance.now())
    })
    resizeObserver.observe(container)

    const onVisibility = () => {
      if (!document.hidden) scheduleFrame()
    }
    document.addEventListener('visibilitychange', onVisibility)

    // Initial paint & kick off pulse if already in tune
    renderGauge(performance.now())

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      unsubscribeSpring()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [springCents, isDark, tuningZone, hasSignal, isListening])

  const meta = ZONE_META[tuningZone]

  return (
    <StudioCard
      className={`p-5 sm:p-7 flex flex-col items-center text-center transition-shadow duration-300 ${meta.cardGlowClass}`}
    >
      {/* Top Status Row */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold tracking-wider uppercase transition-colors ${meta.badgeClass}`}
        >
          {tuningZone === 'in-tune' && <CheckCircle2 className="h-3.5 w-3.5" />}
          {meta.label}
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-full studio-card-elevated px-3 py-1 text-[11px] font-medium text-text-secondary">
          <Radio
            className={`h-3 w-3 ${
              isListening
                ? hasSignal
                  ? 'text-live animate-pulse'
                  : 'text-amber animate-pulse'
                : 'text-text-muted'
            }`}
          />
          <span>
            {isListening
              ? hasSignal
                ? 'Live Signal'
                : 'Listening...'
              : `A4 = ${referencePitchHz} Hz`}
          </span>
        </span>
      </div>

      {/* Large Note + Octave Display */}
      <motion.div
        key={`${note}-${octave}`}
        initial={{ scale: 0.92, opacity: 0.6 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={MOTION_SPRINGS.bouncyTap}
        className="flex items-baseline justify-center leading-none"
      >
        <span className="text-7xl sm:text-8xl font-black tracking-tight text-text-primary">
          {note}
        </span>
        <span className="ml-1.5 text-3xl sm:text-4xl font-bold text-amber">{octave}</span>
      </motion.div>

      {/* Signed Cents Offset & Hz Readout (updated via direct DOM refs for zero re-renders) */}
      <div className="mt-3 flex flex-col items-center gap-1">
        <span
          ref={centsLabelRef}
          className={`font-mono text-lg font-bold transition-colors ${meta.textClass}`}
        >
          +0.0 cents
        </span>
        <p className="text-xs text-text-secondary font-mono">
          Target: {targetFrequencyHz.toFixed(2)} Hz
          <span className="mx-2 opacity-40">|</span>
          Detected:{' '}
          <span ref={detectedFreqRef} className="text-text-primary font-semibold">
            {initialDetectedFrequencyHz.toFixed(2)} Hz
          </span>
        </p>
      </div>

      {/* 60fps Canvas Gauge */}
      <div ref={containerRef} className="mt-4 w-full max-w-[440px] flex justify-center">
        <canvas ref={canvasRef} className="block" />
      </div>
    </StudioCard>
  )
}
