import { AnimatePresence, motion } from 'framer-motion'
import { Hand, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { clampBpm, MAX_METRONOME_BPM, MIN_METRONOME_BPM } from '../../audio/metronomeClock'
import { useTheme } from '../../hooks/useTheme'
import { MOTION_SPRINGS } from '../../utils/designTokens'

interface RotaryDialProps {
  bpm: number
  onBpmChange: (nextBpm: number) => void
  isPlaying: boolean
  isAccentBeat: boolean
  beatPulseNonce: number
  onTogglePlay: () => void
  onTapTempo: () => void
}

const TOTAL_TICKS = 85
const MIN_ANGLE_DEG = -120
const MAX_ANGLE_DEG = 120
const SIZE = 290
const CENTER = SIZE / 2
const DIAL_RADIUS = 122

export function RotaryDial({
  bpm,
  onBpmChange,
  isPlaying,
  isAccentBeat,
  beatPulseNonce,
  onTogglePlay,
  onTapTempo,
}: RotaryDialProps) {
  const { isDark } = useTheme()
  const dialWrapRef = useRef<HTMLDivElement | null>(null)
  const isDraggingRef = useRef(false)
  const bpmRef = useRef(bpm)

  useEffect(() => {
    bpmRef.current = bpm
  }, [bpm])

  // Non-passive scroll-wheel fine adjustment when hovering over the rotary dial
  useEffect(() => {
    const el = dialWrapRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      const step = e.shiftKey ? 5 : 1
      const delta = e.deltaY < 0 ? step : -step
      onBpmChange(clampBpm(bpmRef.current + delta))
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', handleWheel)
    }
  }, [onBpmChange])

  const updateBpmFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = dialWrapRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2

      const angleRad = Math.atan2(clientY - cy, clientX - cx)
      let angleDeg = (angleRad * 180) / Math.PI + 90
      if (angleDeg < 0) angleDeg += 360
      const normalized = angleDeg > 180 ? angleDeg - 360 : angleDeg

      const clampedDeg = Math.max(MIN_ANGLE_DEG, Math.min(MAX_ANGLE_DEG, normalized))
      const fraction = (clampedDeg - MIN_ANGLE_DEG) / (MAX_ANGLE_DEG - MIN_ANGLE_DEG)
      const nextBpm = Math.round(
        MIN_METRONOME_BPM + fraction * (MAX_METRONOME_BPM - MIN_METRONOME_BPM),
      )
      onBpmChange(clampBpm(nextBpm))
    },
    [onBpmChange],
  )

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    // Only drag if touching the outer tick ring area (outside the inner button hub)
    const rect = e.currentTarget.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy)
    if (dist < rect.width * 0.23) return

    e.currentTarget.setPointerCapture(e.pointerId)
    isDraggingRef.current = true
    updateBpmFromPointer(e.clientX, e.clientY)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!isDraggingRef.current) return
    updateBpmFromPointer(e.clientX, e.clientY)
  }

  const handlePointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!isDraggingRef.current) return
    isDraggingRef.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const fraction = (bpm - MIN_METRONOME_BPM) / (MAX_METRONOME_BPM - MIN_METRONOME_BPM)
  const knobAngleRad =
    ((MIN_ANGLE_DEG + fraction * (MAX_ANGLE_DEG - MIN_ANGLE_DEG) - 90) * Math.PI) / 180
  const knobX = CENTER + (DIAL_RADIUS - 8) * Math.cos(knobAngleRad)
  const knobY = CENTER + (DIAL_RADIUS - 8) * Math.sin(knobAngleRad)

  const amberColor = isDark ? '#F59E0B' : '#D97706'
  const unselectedTick = isDark ? 'rgba(113, 113, 122, 0.34)' : 'rgba(113, 113, 122, 0.28)'
  const primaryColor = isDark ? '#FAFAFA' : '#111113'

  const ticks = useMemo(() => {
    const items: Array<{
      x1: number
      y1: number
      x2: number
      y2: number
      isMajor: boolean
      tickFraction: number
    }> = []

    for (let i = 0; i < TOTAL_TICKS; i++) {
      const tickFraction = i / (TOTAL_TICKS - 1)
      const angleDeg = MIN_ANGLE_DEG + tickFraction * (MAX_ANGLE_DEG - MIN_ANGLE_DEG)
      const angleRad = ((angleDeg - 90) * Math.PI) / 180
      const isMajor = i % 5 === 0
      const tickLen = isMajor ? 15 : 8.5
      const innerR = DIAL_RADIUS - tickLen

      items.push({
        x1: CENTER + innerR * Math.cos(angleRad),
        y1: CENTER + innerR * Math.sin(angleRad),
        x2: CENTER + DIAL_RADIUS * Math.cos(angleRad),
        y2: CENTER + DIAL_RADIUS * Math.sin(angleRad),
        isMajor,
        tickFraction,
      })
    }
    return items
  }, [])

  return (
    <div
      ref={dialWrapRef}
      className="relative flex items-center justify-center w-[290px] h-[290px] mx-auto select-none"
    >
      {/* Expanding Beat-Synced Pulse Rings */}
      <AnimatePresence>
        {isPlaying && beatPulseNonce > 0 && (
          <motion.span
            key={`pulse-${beatPulseNonce}`}
            initial={{ scale: 0.56, opacity: isAccentBeat ? 0.58 : 0.34 }}
            animate={{ scale: 1.15, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={`pointer-events-none absolute inset-4 rounded-full border-2 gpu-layer ${
              isAccentBeat ? 'border-amber' : 'border-text-secondary/50'
            }`}
          />
        )}
      </AnimatePresence>

      {/* Core Dial Scale Pop on Beat */}
      <motion.div
        animate={
          isPlaying && beatPulseNonce > 0
            ? { scale: [isAccentBeat ? 1.055 : 1.028, 1] }
            : { scale: 1 }
        }
        transition={MOTION_SPRINGS.beatPulse}
        className="relative w-full h-full flex items-center justify-center gpu-layer"
      >
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
          aria-label="85-tick rotary tempo dial"
        >
          {/* 85 Radial Ticks */}
          {ticks.map((t, idx) => {
            const active = t.tickFraction <= fraction + 0.002
            return (
              <line
                key={idx}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={active ? amberColor : unselectedTick}
                strokeWidth={t.isMajor ? 2.4 : 1.25}
                strokeLinecap="round"
              />
            )
          })}

          {/* Interactive Dial Knob Halo & Ring */}
          <circle cx={knobX} cy={knobY} r={15} fill={amberColor} fillOpacity={0.22} />
          <circle
            cx={knobX}
            cy={knobY}
            r={9.5}
            fill={isDark ? '#121215' : '#FFFFFF'}
            stroke={primaryColor}
            strokeWidth={2.4}
          />
        </svg>

        {/* Center Play/Pause + Tap Tempo Controls */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none gap-3">
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.88 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Stop Metronome' : 'Start Metronome'}
            className={`pointer-events-auto h-16 w-16 rounded-full flex items-center justify-center border shadow-xl cursor-pointer gpu-layer ${
              isPlaying
                ? 'bg-amber text-[#1A1000] border-amber/80 shadow-[0_0_28px_rgba(245,158,11,0.35)]'
                : 'bg-cta-bg text-cta-text border-rim'
            }`}
          >
            {isPlaying ? (
              <Pause className="h-7 w-7 fill-current" />
            ) : (
              <Play className="h-7 w-7 fill-current ml-0.5" />
            )}
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.85 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={onTapTempo}
            title="Tap Tempo"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full studio-card-elevated px-3.5 py-1.5 text-[11px] font-semibold text-text-primary hover:border-amber/60 cursor-pointer"
          >
            <Hand className="h-3.5 w-3.5 text-amber" />
            <span>Tap</span>
          </motion.button>
        </div>
      </motion.div>
    </div>
  )
}

