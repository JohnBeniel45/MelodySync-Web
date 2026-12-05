import { motion } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { MAX_METRONOME_BPM, MIN_METRONOME_BPM, clampBpm } from '../../audio/metronomeClock'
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

const TOTAL_TICKS = 61
const MIN_ANGLE_DEG = -132
const MAX_ANGLE_DEG = 132

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

export function RotaryDial({
  bpm,
  onBpmChange,
  isPlaying,
  isAccentBeat,
  beatPulseNonce,
  onTogglePlay,
  onTapTempo,
}: RotaryDialProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const draggingRef = useRef(false)

  const cx = 140
  const cy = 140
  const tickOuterR = 122

  const ratio = (bpm - MIN_METRONOME_BPM) / (MAX_METRONOME_BPM - MIN_METRONOME_BPM)
  const currentAngle = MIN_ANGLE_DEG + ratio * (MAX_ANGLE_DEG - MIN_ANGLE_DEG)

  const updateBpmFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current
      if (!svg) return
      const rect = svg.getBoundingClientRect()
      const dx = clientX - (rect.left + rect.width / 2)
      const dy = clientY - (rect.top + rect.height / 2)
      let angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI
      if (angleDeg < MIN_ANGLE_DEG) angleDeg = MIN_ANGLE_DEG
      if (angleDeg > MAX_ANGLE_DEG) angleDeg = MAX_ANGLE_DEG
      const pct = (angleDeg - MIN_ANGLE_DEG) / (MAX_ANGLE_DEG - MIN_ANGLE_DEG)
      const nextBpm = Math.round(
        MIN_METRONOME_BPM + pct * (MAX_METRONOME_BPM - MIN_METRONOME_BPM),
      )
      onBpmChange(clampBpm(nextBpm))
    },
    [onBpmChange],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      draggingRef.current = true
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Ignore if capture is unsupported
      }
      updateBpmFromPointer(e.clientX, e.clientY)
    },
    [updateBpmFromPointer],
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!draggingRef.current) return
      updateBpmFromPointer(e.clientX, e.clientY)
    },
    [updateBpmFromPointer],
  )

  const stopDrag = useCallback(() => {
    draggingRef.current = false
  }, [])

  return (
    <div className="flex flex-col items-center select-none">
      <div className="relative flex items-center justify-center w-64 sm:w-72">
        {/* Beat Flash Outer Aura */}
        {isPlaying && (
          <motion.div
            key={beatPulseNonce}
            initial={{ scale: 0.94, opacity: isAccentBeat ? 0.65 : 0.4 }}
            animate={{ scale: 1.07, opacity: 0 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className={`pointer-events-none absolute inset-4 rounded-full border-2 ${
              isAccentBeat ? 'border-amber' : 'border-emerald-400/70'
            }`}
          />
        )}

        <svg
          ref={svgRef}
          viewBox="0 0 280 280"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          className="w-full h-auto touch-none cursor-grab active:cursor-grabbing"
          role="slider"
          aria-label="Rotary tempo dial in BPM"
          aria-valuemin={MIN_METRONOME_BPM}
          aria-valuemax={MAX_METRONOME_BPM}
          aria-valuenow={bpm}
        >
          {/* Outer Liquid Glass Rim Ring */}
          <circle
            cx={cx}
            cy={cy}
            r={126}
            fill="var(--ms-surface)"
            fillOpacity={0.55}
            stroke="var(--ms-glass-border)"
            strokeWidth={1.5}
          />

          {/* Calibration Tick Marks */}
          {Array.from({ length: TOTAL_TICKS }, (_, idx) => {
            const frac = idx / (TOTAL_TICKS - 1)
            const angle = MIN_ANGLE_DEG + frac * (MAX_ANGLE_DEG - MIN_ANGLE_DEG)
            const isMajor = idx % 10 === 0
            const active = frac <= ratio + 0.005
            const pOuter = polar(cx, cy, tickOuterR, angle)
            const pInner = polar(cx, cy, tickOuterR - (isMajor ? 12 : 6), angle)
            return (
              <line
                key={idx}
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke={
                  active
                    ? 'var(--ms-amber)'
                    : isMajor
                      ? 'var(--ms-text-muted)'
                      : 'var(--ms-border)'
                }
                strokeWidth={isMajor ? 2.4 : 1.3}
                strokeLinecap="round"
                opacity={active ? 1 : 0.65}
              />
            )
          })}

          {/* Inner Knob Disc */}
          <circle
            cx={cx}
            cy={cy}
            r={92}
            fill="var(--ms-surface-elevated)"
            stroke="var(--ms-glass-border)"
            strokeWidth={1.5}
          />

          {/* Orbiting Brass Marker Thumb */}
          {(() => {
            const thumb = polar(cx, cy, 82, currentAngle)
            return (
              <circle
                cx={thumb.x}
                cy={thumb.y}
                r={7}
                fill="var(--ms-amber)"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            )
          })()}
        </svg>

        {/* Center Readout & Liquid Glass Action Buttons */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-text-muted">
            Tempo
          </span>
          <span className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-text-primary leading-none my-1">
            {bpm}
          </span>
          <span className="text-[11px] font-semibold text-amber">BPM</span>

          <div className="pointer-events-auto mt-2.5 flex items-center gap-2">
            <motion.button
              type="button"
              onClick={onTogglePlay}
              whileTap={{ scale: 0.92 }}
              transition={MOTION_SPRINGS.bouncyTap}
              aria-label={isPlaying ? 'Stop metronome' : 'Start metronome'}
              className={`flex h-10 w-10 items-center justify-center rounded-full shadow-md transition cursor-pointer ${
                isPlaying
                  ? 'bg-rose-500 text-white'
                  : 'bg-amber text-[#09090B]'
              }`}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 ml-0.5" />
              )}
            </motion.button>

            <motion.button
              type="button"
              onClick={onTapTempo}
              whileTap={{ scale: 0.92 }}
              transition={MOTION_SPRINGS.bouncyTap}
              className="rounded-full liquid-glass-pill px-3 py-2 text-[11px] font-bold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              TAP
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  )
}
