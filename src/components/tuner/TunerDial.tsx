import { motion, useSpring, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { CheckCircle2, ArrowDown, ArrowUp, Radio } from 'lucide-react'
import type { RefObject } from 'react'
import { MOTION_SPRINGS } from '../../utils/designTokens'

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

const MAJOR_TICKS = [-50, -25, 0, 25, 50] as const
const ALL_TICKS = Array.from({ length: 21 }, (_, idx) => -50 + idx * 5)

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  }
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
  const targetAngle = useTransform(centsMotionValue, [-50, 50], [-62, 62])
  const needleAngle = useSpring(targetAngle, MOTION_SPRINGS.tunerNeedle)

  const cx = 160
  const cy = 154
  const radius = 114

  const isLocked = tuningZone === 'in_tune'
  const zoneMeta = (() => {
    if (tuningZone === 'in_tune') {
      return {
        label: 'PERFECT PITCH • IN TUNE',
        pillClass:
          'bg-emerald-500/15 text-emerald-500 border-emerald-500/35 shadow-[0_0_20px_rgba(16,185,129,0.22)]',
        needleColor: '#10B981',
        Icon: CheckCircle2,
      }
    }
    if (tuningZone === 'flat') {
      return {
        label: 'TUNE UP • FLAT',
        pillClass: 'bg-amber/15 text-amber border-amber/35',
        needleColor: '#F59E0B',
        Icon: ArrowUp,
      }
    }
    if (tuningZone === 'sharp') {
      return {
        label: 'TUNE DOWN • SHARP',
        pillClass: 'bg-rose-500/15 text-rose-500 border-rose-500/35',
        needleColor: '#F43F5E',
        Icon: ArrowDown,
      }
    }
    return {
      label: isListening ? 'LISTENING • PLUCK STRING' : 'READY • STUDIO STANDBY',
      pillClass: 'liquid-glass-pill text-text-secondary',
      needleColor: '#F59E0B',
      Icon: Radio,
    }
  })()

  const StatusIcon = zoneMeta.Icon
  const toleranceCents = preciseMode ? 2 : 3

  return (
    <div className="flex flex-col items-center w-full">
      {/* Top Status & Calibration Strip */}
      <div className="w-full flex items-center justify-between gap-2 mb-3">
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

        <p className="mt-1 font-mono text-[11px] text-text-muted">
          Target: {targetFrequencyHz.toFixed(2)} Hz • Detected:{' '}
          <span ref={detectedFreqRef} className="text-text-secondary font-semibold">
            {initialDetectedFrequencyHz.toFixed(2)} Hz
          </span>
        </p>
      </div>

      {/* Compact 60fps Semicircular Arc Needle Gauge */}
      <div className="relative w-full max-w-[330px] flex justify-center">
        <svg
          viewBox="0 0 320 174"
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label={`Tuner dial showing ${note}${octave}`}
        >
          {/* Ambient Emerald Lock Ring */}
          {isLocked && (
            <motion.circle
              cx={cx}
              cy={cy}
              r={46}
              initial={{ scale: 0.75, opacity: 0.55 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
              fill="none"
              stroke="#10B981"
              strokeWidth={2}
            />
          )}

          {/* Outer Arc Track */}
          <path
            d={`M ${polarToCartesian(cx, cy, radius, -62).x} ${
              polarToCartesian(cx, cy, radius, -62).y
            } A ${radius} ${radius} 0 0 1 ${polarToCartesian(cx, cy, radius, 62).x} ${
              polarToCartesian(cx, cy, radius, 62).y
            }`}
            fill="none"
            stroke="var(--ms-border)"
            strokeWidth={3.5}
            strokeLinecap="round"
            opacity={0.75}
          />

          {/* Sweet Spot Emerald Arc (±3c or ±2c zone) */}
          <path
            d={`M ${polarToCartesian(cx, cy, radius, -5).x} ${
              polarToCartesian(cx, cy, radius, -5).y
            } A ${radius} ${radius} 0 0 1 ${polarToCartesian(cx, cy, radius, 5).x} ${
              polarToCartesian(cx, cy, radius, 5).y
            }`}
            fill="none"
            stroke="#10B981"
            strokeWidth={5.5}
            strokeLinecap="round"
          />

          {/* Precision Tick Marks */}
          {ALL_TICKS.map((tickCents) => {
            const angle = (tickCents / 50) * 62
            const isMajor = (MAJOR_TICKS as readonly number[]).includes(tickCents)
            const isZero = tickCents === 0
            const outer = polarToCartesian(cx, cy, radius + (isMajor ? 10 : 6), angle)
            const inner = polarToCartesian(cx, cy, radius - (isMajor ? 9 : 4), angle)
            const labelPos = polarToCartesian(cx, cy, radius + 22, angle)

            return (
              <g key={tickCents}>
                <line
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={
                    isZero
                      ? '#10B981'
                      : isMajor
                        ? 'var(--ms-text-secondary)'
                        : 'var(--ms-border)'
                  }
                  strokeWidth={isZero ? 3 : isMajor ? 2 : 1.2}
                  strokeLinecap="round"
                />
                {isMajor && (
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 3}
                    textAnchor="middle"
                    className={`font-mono text-[9.5px] font-bold ${
                      isZero ? 'fill-emerald-500' : 'fill-text-muted'
                    }`}
                  >
                    {tickCents > 0 ? `+${tickCents}` : tickCents}
                  </text>
                )}
              </g>
            )
          })}

          {/* Inner Soft Gauge Horizon Arc */}
          <path
            d={`M ${polarToCartesian(cx, cy, 58, -60).x} ${
              polarToCartesian(cx, cy, 58, -60).y
            } A 58 58 0 0 1 ${polarToCartesian(cx, cy, 58, 60).x} ${
              polarToCartesian(cx, cy, 58, 60).y
            }`}
            fill="none"
            stroke={zoneMeta.needleColor}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            opacity={0.35}
          />

          {/* 60fps Hardware-Accelerated Needle */}
          <motion.g
            style={{
              rotate: needleAngle,
              transformOrigin: `${cx}px ${cy}px`,
            }}
          >
            <polygon
              points={`${cx - 3.6},${cy} ${cx},${cy - radius + 6} ${cx + 3.6},${cy}`}
              fill={zoneMeta.needleColor}
            />
            <circle
              cx={cx}
              cy={cy - radius + 12}
              r={3.5}
              fill={zoneMeta.needleColor}
              opacity={0.9}
            />
          </motion.g>

          {/* Pivot Jewel Cap */}
          <circle
            cx={cx}
            cy={cy}
            r={8.5}
            fill="var(--ms-surface-elevated)"
            stroke={zoneMeta.needleColor}
            strokeWidth={3}
          />
          <circle cx={cx} cy={cy} r={3} fill={zoneMeta.needleColor} />
        </svg>
      </div>

      {/* Tolerance Hint */}
      <p className="mt-0.5 text-[11px] font-medium text-text-muted">
        Lock Window: ±{toleranceCents}¢ • {preciseMode ? 'Studio Precision' : 'Standard'}
      </p>
    </div>
  )
}
