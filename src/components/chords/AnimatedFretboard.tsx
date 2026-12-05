import { motion } from 'framer-motion'
import { useCallback, useEffect, useRef } from 'react'
import { useTheme } from '../../hooks/useTheme'
import type { ChordDiagramData } from '../../types/melodysync'
import { MOTION_SPRINGS } from '../../utils/designTokens'

interface AnimatedFretboardProps {
  chord: ChordDiagramData
  activeStrumString: number
  onPluckString?: (stringIndex: number) => void
  className?: string
}

const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'e'] as const
const NUM_STRINGS = 6
const NUM_FRETS = 5
const VB_W = 240
const VB_H = 266
const TOP_Y = 38
const BOTTOM_Y = 236
const SIDE_X = 34
const FRETBOARD_W = VB_W - SIDE_X * 2
const FRETBOARD_H = BOTTOM_Y - TOP_Y
const STRING_SPACING = FRETBOARD_W / (NUM_STRINGS - 1)
const FRET_SPACING = FRETBOARD_H / NUM_FRETS

export function AnimatedFretboard({
  chord,
  activeStrumString,
  onPluckString,
  className = '',
}: AnimatedFretboardProps) {
  const { isDark } = useTheme()
  const stringPathRefs = useRef<Array<SVGPathElement | null>>([])
  const vibrationStartRef = useRef<Float64Array>(new Float64Array(NUM_STRINGS))
  const rafIdRef = useRef<number | null>(null)

  const startVibrationLoop = useCallback(() => {
    if (rafIdRef.current !== null || document.hidden) return

    const step = (now: number) => {
      let anyActive = false

      for (let i = 0; i < NUM_STRINGS; i++) {
        const pathEl = stringPathRefs.current[i]
        const startTime = vibrationStartRef.current[i]
        const x = SIDE_X + i * STRING_SPACING
        if (!pathEl) continue

        if (startTime < 0) {
          // Initialize pending vibration timestamp using rAF's monotonic frame clock
          vibrationStartRef.current[i] = now
          anyActive = true
          continue
        }

        if (startTime === 0) {
          pathEl.setAttribute('d', `M ${x} ${TOP_Y} L ${x} ${BOTTOM_Y}`)
          continue
        }

        const elapsedSec = (now - startTime) / 1000
        if (elapsedSec > 0.78) {
          vibrationStartRef.current[i] = 0
          pathEl.setAttribute('d', `M ${x} ${TOP_Y} L ${x} ${BOTTOM_Y}`)
          continue
        }

        anyActive = true
        const decay = Math.exp(-elapsedSec * 4.4)
        const maxDisplacement = (3.8 - i * 0.28) * decay
        const phase = elapsedSec * (68 - i * 5)
        const dx1 = Math.sin(phase) * maxDisplacement
        const dx2 = Math.sin(phase + 0.5) * maxDisplacement
        const midY1 = TOP_Y + FRETBOARD_H * 0.33
        const midY2 = TOP_Y + FRETBOARD_H * 0.67

        pathEl.setAttribute(
          'd',
          `M ${x} ${TOP_Y} C ${x + dx1} ${midY1}, ${x + dx2} ${midY2}, ${x} ${BOTTOM_Y}`,
        )
      }

      if (anyActive && !document.hidden) {
        rafIdRef.current = requestAnimationFrame(step)
      } else {
        rafIdRef.current = null
      }
    }

    rafIdRef.current = requestAnimationFrame(step)
  }, [])

  const triggerStringVibration = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= NUM_STRINGS) return
      vibrationStartRef.current[idx] = -1
      startVibrationLoop()
    },
    [startVibrationLoop],
  )

  useEffect(() => {
    if (activeStrumString >= 0 && activeStrumString < NUM_STRINGS) {
      triggerStringVibration(activeStrumString)
    }
  }, [activeStrumString, triggerStringVibration])

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
      }
    }
  }, [])

  const nutColor = isDark ? '#F4F4F5' : '#18181B'
  const fretColor = isDark ? '#3F3F46' : '#D4D4D8'
  const stringColor = isDark ? '#71717A' : '#A1A1AA'
  const inlayColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'
  const activeColor = isDark ? '#34D399' : '#16A34A'
  const amberColor = isDark ? '#F59E0B' : '#D97706'
  const mutedColor = isDark ? '#FB7185' : '#DC2626'

  // Optional barre bar across finger 1 on fret 1
  const barreIndices = chord.isBarre
    ? chord.frets
        .map((fret, idx) => (fret === 1 && chord.fingers[idx] === 1 ? idx : -1))
        .filter((idx) => idx >= 0)
    : []
  const hasBarreBar = barreIndices.length >= 2

  return (
    <div className={`w-full max-w-[260px] mx-auto select-none ${className}`}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${chord.name} guitar chord diagram`}
      >
        {/* Subtle Fretboard Wood Surface */}
        <rect
          x={SIDE_X}
          y={TOP_Y}
          width={FRETBOARD_W}
          height={FRETBOARD_H}
          rx={4}
          fill={isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.025)'}
        />

        {/* Fret Inlay Markers (Fret 3 & Fret 5) */}
        {[3, 5].map((fretNum) => (
          <circle
            key={`inlay-${fretNum}`}
            cx={VB_W / 2}
            cy={TOP_Y + (fretNum - 0.5) * FRET_SPACING}
            r={4.2}
            fill={inlayColor}
          />
        ))}

        {/* Base Fret Indicator for Barre / Movable Voicings */}
        {chord.baseFret > 1 && (
          <text
            x={SIDE_X - 10}
            y={TOP_Y + FRET_SPACING * 0.5 + 4}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill={amberColor}
          >
            {chord.baseFret}fr
          </text>
        )}

        {/* Nut or Top Fret */}
        <line
          x1={SIDE_X - 1}
          y1={TOP_Y}
          x2={SIDE_X + FRETBOARD_W + 1}
          y2={TOP_Y}
          stroke={chord.baseFret === 1 ? nutColor : fretColor}
          strokeWidth={chord.baseFret === 1 ? 5.5 : 2}
          strokeLinecap="round"
        />

        {/* Fret Wires */}
        {Array.from({ length: NUM_FRETS }, (_, i) => i + 1).map((fret) => {
          const y = TOP_Y + fret * FRET_SPACING
          return (
            <line
              key={`fret-${fret}`}
              x1={SIDE_X}
              y1={y}
              x2={SIDE_X + FRETBOARD_W}
              y2={y}
              stroke={fretColor}
              strokeWidth={1.6}
            />
          )
        })}

        {/* Barre Bar */}
        {hasBarreBar && (
          <motion.rect
            key={`barre-${chord.shortName}`}
            initial={{ scaleX: 0.4, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 0.92 }}
            transition={MOTION_SPRINGS.bouncyTap}
            x={SIDE_X + barreIndices[0] * STRING_SPACING - 8}
            y={TOP_Y + 0.5 * FRET_SPACING - 8}
            width={
              (barreIndices[barreIndices.length - 1] - barreIndices[0]) * STRING_SPACING +
              16
            }
            height={16}
            rx={8}
            fill={amberColor}
            style={{ transformOrigin: 'center' }}
          />
        )}

        {/* 6 Strings + Vibration Paths + Open/Muted Markers + Click Targets */}
        {Array.from({ length: NUM_STRINGS }, (_, stringIdx) => {
          const x = SIDE_X + stringIdx * STRING_SPACING
          const fretVal = chord.frets[stringIdx] ?? -1
          const fingerNum = chord.fingers[stringIdx] ?? 0
          const isStrummed = activeStrumString === stringIdx
          const baseWidth = Math.max(1.1, 3.3 - stringIdx * 0.42)

          return (
            <g key={`string-${stringIdx}`}>
              {/* Vibrating / Static String Path */}
              <path
                ref={(el) => {
                  stringPathRefs.current[stringIdx] = el
                }}
                d={`M ${x} ${TOP_Y} L ${x} ${BOTTOM_Y}`}
                stroke={isStrummed ? activeColor : stringColor}
                strokeWidth={isStrummed ? baseWidth * 1.55 : baseWidth}
                fill="none"
                strokeLinecap="round"
              />

              {/* Open (O) or Muted (X) Nut Marker */}
              {fretVal === -1 && (
                <text
                  x={x}
                  y={TOP_Y - 12}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="800"
                  fill={mutedColor}
                >
                  X
                </text>
              )}
              {fretVal === 0 && (
                <circle
                  cx={x}
                  cy={TOP_Y - 16}
                  r={5}
                  fill="none"
                  stroke={isStrummed ? activeColor : amberColor}
                  strokeWidth={2}
                />
              )}

              {/* Finger Dot with Spring Pop-In */}
              {fretVal > 0 && fretVal <= NUM_FRETS && (
                <motion.g
                  key={`${chord.shortName}-dot-${stringIdx}-${fretVal}`}
                  initial={{ scale: 0.35, opacity: 0 }}
                  animate={{ scale: isStrummed ? 1.15 : 1, opacity: 1 }}
                  transition={MOTION_SPRINGS.bouncyTap}
                  style={{
                    transformOrigin: `${x}px ${TOP_Y + (fretVal - 0.5) * FRET_SPACING}px`,
                  }}
                >
                  <circle
                    cx={x}
                    cy={TOP_Y + (fretVal - 0.5) * FRET_SPACING}
                    r={9.5}
                    fill={isStrummed ? activeColor : amberColor}
                  />
                  {fingerNum > 0 && (
                    <text
                      x={x}
                      y={TOP_Y + (fretVal - 0.5) * FRET_SPACING + 3.5}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="#1A1000"
                    >
                      {fingerNum}
                    </text>
                  )}
                </motion.g>
              )}

              {/* Bottom String Label */}
              <text
                x={x}
                y={BOTTOM_Y + 18}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={isStrummed ? activeColor : isDark ? '#A1A1AA' : '#52525B'}
              >
                {STRING_LABELS[stringIdx]}
              </text>

              {/* Clickable Hit Area for Individual String Pluck */}
              <rect
                x={x - STRING_SPACING / 2}
                y={TOP_Y - 24}
                width={STRING_SPACING}
                height={FRETBOARD_H + 46}
                fill="transparent"
                className={fretVal === -1 ? 'cursor-not-allowed' : 'cursor-pointer'}
                onClick={() => {
                  if (fretVal === -1) return
                  triggerStringVibration(stringIdx)
                  onPluckString?.(stringIdx)
                }}
              />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
