import type { MotionValue } from 'framer-motion'
import { ArrowDown, ArrowUp, CheckCircle2, Radio } from 'lucide-react'
import { useEffect, useRef, type RefObject } from 'react'
import { useTheme } from '../../hooks/useTheme'

export type TuningZone = 'flat' | 'in_tune' | 'sharp' | 'idle'

interface TunerDialProps {
  centsMotionValue: MotionValue<number>
  note: string
  octave: number
  targetFrequencyHz: number
  initialDetectedFrequencyHz: number
  centsLabelRef: RefObject<HTMLSpanElement | null>
  detectedFreqRef: RefObject<HTMLSpanElement | null>
  tuningZone: TuningZone
  isListening: boolean
  hasSignal: boolean
  preciseMode: boolean
  referencePitchHz: number
}

const MAX_SWEEP_DEG = 60
const CANVAS_W = 340
const CANVAS_H = 178

function centsToRad(cents: number): number {
  const clamped = Math.max(-50, Math.min(50, cents))
  const deg = (clamped / 50) * MAX_SWEEP_DEG
  return -Math.PI / 2 + (deg * Math.PI) / 180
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { isDark } = useTheme()

  const zoneRef = useRef(tuningZone)
  const isDarkRef = useRef(isDark)
  const preciseRef = useRef(preciseMode)
  const targetCentsRef = useRef(centsMotionValue.get())
  const displayCentsRef = useRef(centsMotionValue.get())
  const velocityRef = useRef(0)

  useEffect(() => {
    zoneRef.current = tuningZone
  }, [tuningZone])

  useEffect(() => {
    isDarkRef.current = isDark
  }, [isDark])

  useEffect(() => {
    preciseRef.current = preciseMode
  }, [preciseMode])

  useEffect(() => {
    const unsubscribe = centsMotionValue.on('change', (latest) => {
      targetCentsRef.current = Math.max(-50, Math.min(50, latest))
    })
    return unsubscribe
  }, [centsMotionValue])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let lastTime = performance.now()
    let pulsePhase = 0

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = CANVAS_W * dpr
    canvas.height = CANVAS_H * dpr

    const cx = CANVAS_W / 2
    const cy = CANVAS_H - 22
    const R = 114
    const needleTipRadius = R - 10

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000))
      lastTime = now
      pulsePhase += dt * 3.4

      // Critically damped spring step for 60fps needle glide
      const stiffness = 240
      const damping = 26
      const force =
        (targetCentsRef.current - displayCentsRef.current) * stiffness
      velocityRef.current =
        (velocityRef.current + force * dt) * Math.max(0, 1 - damping * dt)
      displayCentsRef.current += velocityRef.current * dt

      const dark = isDarkRef.current
      const zone = zoneRef.current
      const tolCents = preciseRef.current ? 2 : 3

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

      const zoneColor =
        zone === 'in_tune'
          ? '#10B981'
          : zone === 'sharp'
            ? '#F43F5E'
            : '#F59E0B'

      // 1. Concentric Liquid Glass Track Arc at exact radius R
      const startAngle = centsToRad(-50)
      const endAngle = centsToRad(50)

      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, R, startAngle, endAngle)
      ctx.strokeStyle = dark
        ? 'rgba(255, 255, 255, 0.14)'
        : 'rgba(15, 23, 42, 0.12)'
      ctx.lineWidth = 10
      ctx.lineCap = 'round'
      ctx.stroke()

      // Subtle inner concentric guide ring (inside needle sweep, faint specular)
      ctx.beginPath()
      ctx.arc(cx, cy, R - 34, startAngle, endAngle)
      ctx.strokeStyle = dark
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(15, 23, 42, 0.07)'
      ctx.lineWidth = 1
      ctx.stroke()

      // 2. Emerald In-Tune Sweet-Spot Sector along exact radius R
      const tolStart = centsToRad(-tolCents - 1.5)
      const tolEnd = centsToRad(tolCents + 1.5)
      ctx.beginPath()
      ctx.arc(cx, cy, R, tolStart, tolEnd)
      ctx.strokeStyle =
        zone === 'in_tune'
          ? 'rgba(16, 185, 129, 0.95)'
          : 'rgba(16, 185, 129, 0.45)'
      ctx.lineWidth = 10
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()

      // 3. Major & Minor Ticks along radius R
      for (let c = -50; c <= 50; c += 5) {
        const angle = centsToRad(c)
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const isZero = c === 0
        const isMajor = c === -50 || c === -25 || c === 25 || c === 50

        if (isZero) {
          // Sharp glowing diamond center notch at 0c (no overlapping '+')
          const dx = cx + cos * R
          const dy = cy + sin * R
          ctx.save()
          ctx.translate(dx, dy)
          ctx.beginPath()
          ctx.moveTo(0, -8)
          ctx.lineTo(5.5, 0)
          ctx.lineTo(0, 8)
          ctx.lineTo(-5.5, 0)
          ctx.closePath()
          ctx.fillStyle = '#10B981'
          if (zone === 'in_tune') {
            ctx.shadowColor = '#10B981'
            ctx.shadowBlur = 12
          }
          ctx.fill()
          ctx.restore()

          // Crisp '0c' label above diamond
          ctx.font = '700 10.5px ui-monospace, SFMono-Regular, monospace'
          ctx.fillStyle = '#10B981'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('0c', cx + cos * (R + 21), cy + sin * (R + 21))
          continue
        }

        const innerR = isMajor ? R - 10 : R - 6
        const outerR = isMajor ? R + 7 : R + 3
        ctx.beginPath()
        ctx.moveTo(cx + cos * innerR, cy + sin * innerR)
        ctx.lineTo(cx + cos * outerR, cy + sin * outerR)
        ctx.strokeStyle = isMajor
          ? dark
            ? 'rgba(244, 244, 245, 0.72)'
            : 'rgba(24, 24, 27, 0.65)'
          : dark
            ? 'rgba(255, 255, 255, 0.24)'
            : 'rgba(15, 23, 42, 0.22)'
        ctx.lineWidth = isMajor ? 2.2 : 1.2
        ctx.lineCap = 'round'
        ctx.stroke()

        if (isMajor) {
          ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace'
          ctx.fillStyle = dark
            ? 'rgba(161, 161, 170, 0.92)'
            : 'rgba(82, 82, 91, 0.9)'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          const label = c > 0 ? `+${c}` : `${c}`
          ctx.fillText(label, cx + cos * (R + 21), cy + sin * (R + 21))
        }
      }

      // 4. Harmonic Lock Pulse Halo around Pivot when In-Tune
      if (zone === 'in_tune') {
        const pulse = (Math.sin(pulsePhase) + 1) * 0.5
        ctx.beginPath()
        ctx.arc(cx, cy, 18 + pulse * 14, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(16, 185, 129, ${(0.42 - pulse * 0.28).toFixed(3)})`
        ctx.lineWidth = 2
        ctx.stroke()
      }

      // 5. Tapered 60fps Needle terminating precisely at R - 10px
      const needleAngle = centsToRad(displayCentsRef.current)
      const nCos = Math.cos(needleAngle)
      const nSin = Math.sin(needleAngle)
      const perpX = -nSin
      const perpY = nCos

      const tipX = cx + nCos * needleTipRadius
      const tipY = cy + nSin * needleTipRadius

      ctx.save()
      ctx.shadowColor = zoneColor
      ctx.shadowBlur = zone === 'in_tune' ? 14 : 8
      ctx.beginPath()
      ctx.moveTo(cx + perpX * 3.8, cy + perpY * 3.8)
      ctx.lineTo(tipX, tipY)
      ctx.lineTo(cx - perpX * 3.8, cy - perpY * 3.8)
      ctx.closePath()
      ctx.fillStyle = zoneColor
      ctx.fill()

      // Precision luminous tip dot right at R - 10
      ctx.beginPath()
      ctx.arc(tipX, tipY, 2.5, 0, Math.PI * 2)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.restore()

      // 6. Anchor Pivot Hub at exact (cx, cy)
      ctx.beginPath()
      ctx.arc(cx, cy, 9.5, 0, Math.PI * 2)
      ctx.fillStyle = dark ? '#18181B' : '#FFFFFF'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = zoneColor
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2)
      ctx.fillStyle = zoneColor
      ctx.fill()

      rafId = window.requestAnimationFrame(drawFrame)
    }

    rafId = window.requestAnimationFrame(drawFrame)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [])

  const zoneMeta = (() => {
    if (tuningZone === 'in_tune') {
      return {
        label: 'PERFECT PITCH • IN TUNE',
        pillClass:
          'bg-emerald-500/15 text-emerald-500 border-emerald-500/35 shadow-[0_0_20px_rgba(16,185,129,0.22)]',
        Icon: CheckCircle2,
      }
    }
    if (tuningZone === 'flat') {
      return {
        label: 'TUNE UP • FLAT',
        pillClass: 'bg-amber/15 text-amber border-amber/35',
        Icon: ArrowUp,
      }
    }
    if (tuningZone === 'sharp') {
      return {
        label: 'TUNE DOWN • SHARP',
        pillClass: 'bg-rose-500/15 text-rose-500 border-rose-500/35',
        Icon: ArrowDown,
      }
    }
    return {
      label: isListening ? 'LISTENING • PLUCK STRING' : 'READY • STUDIO STANDBY',
      pillClass: 'liquid-glass-pill text-text-secondary',
      Icon: Radio,
    }
  })()

  const StatusIcon = zoneMeta.Icon
  const toleranceCents = preciseMode ? 2 : 3

  return (
    <div className="flex flex-col items-center w-full">
      {/* Top Status & Calibration Strip */}
      <div className="w-full flex items-center justify-between gap-2 mb-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide transition-all ${zoneMeta.pillClass}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {zoneMeta.label}
        </span>

        <span className="inline-flex items-center rounded-full liquid-glass-pill px-2.5 py-1 font-mono text-[11px] font-semibold text-text-secondary">
          A4 = {referencePitchHz} Hz
        </span>
      </div>

      {/* Crisp Note & Cents Centerpiece */}
      <div className="flex flex-col items-center text-center mb-1">
        <div className="flex items-baseline justify-center gap-1 leading-none">
          <span className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-text-primary">
            {note}
          </span>
          <span className="font-mono text-2xl sm:text-3xl font-bold text-amber">
            {octave}
          </span>
        </div>

        <span
          ref={centsLabelRef}
          className={`mt-1.5 font-mono text-sm font-bold tracking-tight ${
            tuningZone === 'in_tune'
              ? 'text-emerald-500'
              : tuningZone === 'sharp'
                ? 'text-rose-500'
                : tuningZone === 'flat'
                  ? 'text-amber'
                  : 'text-text-secondary'
          }`}
        >
          {hasSignal ? '+0.0 cents' : '±0.0 cents'}
        </span>

        <p className="mt-0.5 font-mono text-[11px] text-text-muted">
          Target: {targetFrequencyHz.toFixed(2)} Hz • Detected:{' '}
          <span ref={detectedFreqRef} className="text-text-secondary font-semibold">
            {initialDetectedFrequencyHz.toFixed(2)} Hz
          </span>
        </p>
      </div>

      {/* Single-Origin 60fps Canvas Gauge */}
      <div className="relative w-full max-w-[320px] mx-auto flex justify-center">
        <canvas
          ref={canvasRef}
          style={{ width: `${CANVAS_W}px`, height: `${CANVAS_H}px` }}
          className="max-w-full h-auto select-none"
          role="img"
          aria-label={`Tuner gauge showing ${note}${octave}`}
        />
      </div>

      {/* Tolerance Hint */}
      <p className="mt-0.5 text-[11px] font-medium text-text-muted">
        Lock Window: ±{toleranceCents}¢ • {preciseMode ? 'Studio Precision' : 'Standard'}
      </p>
    </div>
  )
}
