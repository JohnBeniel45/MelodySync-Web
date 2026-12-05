import { motion, AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { OPEN_STRING_FREQUENCIES } from '../../audio/chordSynth'
import { frequencyToNearestNote, scaleFrequencyForA4 } from '../../audio/pitchDetector'
import type { ChordDiagramData } from '../../types/melodysync'
import { MOTION_SPRINGS } from '../../utils/designTokens'

interface AnimatedFretboardProps {
  chord: ChordDiagramData
  vibratingStrings?: number[]
  strumPulseNonce?: number
  strumMode?: 'down' | 'up' | 'arpeggio' | 'chuck' | null
  referencePitchHz?: number
  onPluckString?: (
    stringIndex: number,
    frequencyHz: number,
    noteLabel: string,
  ) => void
  compact?: boolean
}

const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'e'] as const
const FRET_ROWS = 5
const PADDING_X = 36
const PADDING_TOP = 46
const BOARD_WIDTH = 200
const BOARD_HEIGHT = 190
const SVG_WIDTH = 272
const SVG_HEIGHT = 274

const STRING_GAUGES = [2.7, 2.35, 2.05, 1.75, 1.5, 1.25] as const

export function AnimatedFretboard({
  chord,
  vibratingStrings = [],
  strumPulseNonce = 0,
  strumMode = null,
  referencePitchHz = 440,
  onPluckString,
  compact = false,
}: AnimatedFretboardProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const isRakingRef = useRef(false)
  const lastRakedRef = useRef<number | null>(null)
  const pluckTimersRef = useRef<Map<number, number>>(new Map())
  const [localRinging, setLocalRinging] = useState<number[]>([])
  const [lastPluckedInfo, setLastPluckedInfo] = useState<{
    stringIndex: number
    noteLabel: string
    nonce: number
  } | null>(null)

  const stringX = useCallback(
    (idx: number) => PADDING_X + (idx / 5) * BOARD_WIDTH,
    [],
  )

  const fretY = useCallback(
    (fretRow: number) => PADDING_TOP + (fretRow / FRET_ROWS) * BOARD_HEIGHT,
    [],
  )

  // Compute exact Hz and sounding note label (e.g. "C3", "E3", "G3") per string
  const stringMetadata = useMemo(() => {
    return Array.from({ length: 6 }, (_, idx) => {
      const fretVal = chord.frets[idx] ?? -1
      const muted = fretVal === -1
      const baseFreq = scaleFrequencyForA4(
        OPEN_STRING_FREQUENCIES[idx],
        referencePitchHz,
      )
      const effectiveFret = muted
        ? 0
        : fretVal === 0
          ? 0
          : chord.baseFret - 1 + fretVal
      const frequencyHz = muted ? 0 : baseFreq * Math.pow(2, effectiveFret / 12)
      const noteInfo = muted
        ? null
        : frequencyToNearestNote(frequencyHz, referencePitchHz)
      const noteLabel = noteInfo ? `${noteInfo.note}${noteInfo.octave}` : 'X'
      return {
        stringIndex: idx,
        fretVal,
        muted,
        frequencyHz,
        noteLabel,
      }
    })
  }, [chord.baseFret, chord.frets, referencePitchHz])

  useEffect(() => {
    const timersMap = pluckTimersRef.current
    return () => {
      timersMap.forEach((timerId) => window.clearTimeout(timerId))
      timersMap.clear()
    }
  }, [])

  const triggerStringPluck = useCallback(
    (stringIndex: number) => {
      const meta = stringMetadata[stringIndex]
      if (!meta || meta.muted) return

      setLocalRinging((prev) =>
        prev.includes(stringIndex) ? prev : [...prev, stringIndex],
      )
      setLastPluckedInfo({
        stringIndex,
        noteLabel: meta.noteLabel,
        nonce: Date.now() + stringIndex,
      })

      const existingTimer = pluckTimersRef.current.get(stringIndex)
      if (existingTimer) {
        window.clearTimeout(existingTimer)
      }
      const nextTimer = window.setTimeout(() => {
        setLocalRinging((prev) => prev.filter((idx) => idx !== stringIndex))
        pluckTimersRef.current.delete(stringIndex)
      }, 680)
      pluckTimersRef.current.set(stringIndex, nextTimer)

      onPluckString?.(stringIndex, meta.frequencyHz, meta.noteLabel)
    },
    [onPluckString, stringMetadata],
  )

  const resolveStringFromClientX = useCallback(
    (clientX: number): number | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width <= 0) return null
      const svgX = ((clientX - rect.left) / rect.width) * SVG_WIDTH
      if (svgX < PADDING_X - 24 || svgX > PADDING_X + BOARD_WIDTH + 24) {
        return null
      }
      const rawIndex = Math.round(((svgX - PADDING_X) / BOARD_WIDTH) * 5)
      return Math.max(0, Math.min(5, rawIndex))
    },
    [],
  )

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      isRakingRef.current = true
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Ignore if pointer capture is unavailable
      }
      const idx = resolveStringFromClientX(e.clientX)
      if (idx !== null) {
        lastRakedRef.current = idx
        triggerStringPluck(idx)
      }
    },
    [resolveStringFromClientX, triggerStringPluck],
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!isRakingRef.current) return
      const idx = resolveStringFromClientX(e.clientX)
      if (idx !== null && idx !== lastRakedRef.current) {
        lastRakedRef.current = idx
        triggerStringPluck(idx)
      }
    },
    [resolveStringFromClientX, triggerStringPluck],
  )

  const stopRake = useCallback(() => {
    isRakingRef.current = false
    lastRakedRef.current = null
  }, [])

  const activeSet = useMemo(() => {
    const merged = new Set<number>()
    for (const s of vibratingStrings) merged.add(s)
    for (const s of localRinging) merged.add(s)
    return merged
  }, [localRinging, vibratingStrings])

  const markerFrets = [3, 5, 7, 9, 12]

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* Floating Sounding Note Pill Badge */}
      <div className="h-8 mb-1 flex items-center justify-center">
        <AnimatePresence mode="popLayout">
          {lastPluckedInfo ? (
            <motion.div
              key={lastPluckedInfo.nonce}
              initial={{ opacity: 0, y: 6, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.9 }}
              transition={MOTION_SPRINGS.bouncyTap}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold liquid-glass-pill text-text-primary shadow-sm"
            >
              <span className="h-2 w-2 rounded-full bg-amber shadow-[0_0_8px_var(--ms-amber)]" />
              <span className="font-mono text-amber">
                {lastPluckedInfo.noteLabel}
              </span>
              <span className="text-[11px] text-text-muted">
                String {6 - lastPluckedInfo.stringIndex}
              </span>
            </motion.div>
          ) : (
            <motion.div
              key="rake-hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-[11px] font-medium text-text-muted"
            >
              Tap or swipe across strings to play
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopRake}
        onPointerCancel={stopRake}
        onPointerLeave={stopRake}
        role="img"
        aria-label={`${chord.name} interactive guitar fretboard diagram`}
        className={`${
          compact ? 'w-52 sm:w-56' : 'w-60 sm:w-64'
        } h-auto touch-none cursor-grab active:cursor-grabbing overflow-visible`}
      >
        <defs>
          <linearGradient id="msFretboardWood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ms-surface-elevated)" stopOpacity="0.96" />
            <stop offset="100%" stopColor="var(--ms-surface)" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id="msStringAmber" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id="msStrumBeam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0" />
            <stop offset="50%" stopColor="#FBBF24" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle fretboard backing plate */}
        <rect
          x={PADDING_X - 6}
          y={PADDING_TOP}
          width={BOARD_WIDTH + 12}
          height={BOARD_HEIGHT}
          rx={10}
          fill="url(#msFretboardWood)"
          stroke="var(--ms-glass-border)"
          strokeWidth={1}
        />

        {/* Base fret badge for high positions */}
        {chord.baseFret > 1 && (
          <text
            x={PADDING_X - 18}
            y={fretY(0.58)}
            textAnchor="middle"
            className="fill-amber font-mono text-[11px] font-bold"
          >
            {chord.baseFret}fr
          </text>
        )}

        {/* Fretboard Position Inlay Dots */}
        {Array.from({ length: FRET_ROWS }, (_, rowIdx) => {
          const actualFret = chord.baseFret + rowIdx
          if (!markerFrets.includes(actualFret)) return null
          const yMid = fretY(rowIdx + 0.5)
          if (actualFret === 12) {
            return (
              <g key={`inlay-${actualFret}`} opacity={0.28}>
                <circle
                  cx={PADDING_X + BOARD_WIDTH * 0.34}
                  cy={yMid}
                  r={4.5}
                  fill="var(--ms-text-muted)"
                />
                <circle
                  cx={PADDING_X + BOARD_WIDTH * 0.66}
                  cy={yMid}
                  r={4.5}
                  fill="var(--ms-text-muted)"
                />
              </g>
            )
          }
          return (
            <circle
              key={`inlay-${actualFret}`}
              cx={PADDING_X + BOARD_WIDTH * 0.5}
              cy={yMid}
              r={4.5}
              fill="var(--ms-text-muted)"
              opacity={0.26}
            />
          )
        })}

        {/* Horizontal Fret Wires */}
        {Array.from({ length: FRET_ROWS + 1 }, (_, rowIdx) => {
          const y = fretY(rowIdx)
          const isNut = rowIdx === 0 && chord.baseFret === 1
          return (
            <line
              key={`fret-${rowIdx}`}
              x1={PADDING_X}
              y1={y}
              x2={PADDING_X + BOARD_WIDTH}
              y2={y}
              stroke={isNut ? 'var(--ms-text-primary)' : 'var(--ms-border)'}
              strokeWidth={isNut ? 4.5 : 1.5}
              strokeLinecap="round"
            />
          )
        })}

        {/* Vertical Strings (Static or Vibrating Damped Sine) */}
        {stringMetadata.map((meta) => {
          const x = stringX(meta.stringIndex)
          const isVibrating = activeSet.has(meta.stringIndex) && !meta.muted
          const topY = PADDING_TOP
          const bottomY = PADDING_TOP + BOARD_HEIGHT
          const midY = (topY + bottomY) / 2
          const gauge = STRING_GAUGES[meta.stringIndex]

          return (
            <g key={`str-${meta.stringIndex}`}>
              {/* Nut indicator: X or Open O */}
              {meta.muted ? (
                <text
                  x={x}
                  y={PADDING_TOP - 15}
                  textAnchor="middle"
                  className="fill-rose-500 font-sans text-[13px] font-bold"
                >
                  ×
                </text>
              ) : (
                <g>
                  <circle
                    cx={x}
                    cy={PADDING_TOP - 19}
                    r={6.5}
                    fill={
                      isVibrating
                        ? 'var(--ms-amber)'
                        : meta.fretVal === 0
                          ? 'transparent'
                          : 'var(--ms-surface-elevated)'
                    }
                    stroke={
                      isVibrating
                        ? 'var(--ms-amber)'
                        : meta.fretVal === 0
                          ? 'var(--ms-amber)'
                          : 'var(--ms-border)'
                    }
                    strokeWidth={meta.fretVal === 0 ? 2.2 : 1.2}
                    opacity={meta.fretVal === 0 || isVibrating ? 1 : 0.72}
                  />
                  {/* Rising Sounding Note Pill above active string */}
                  {isVibrating && (
                    <motion.g
                      key={`pill-${chord.name}-${meta.stringIndex}-${strumPulseNonce}`}
                      initial={{ opacity: 0, y: 8, scale: 0.72 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={MOTION_SPRINGS.bouncyTap}
                    >
                      <rect
                        x={x - 13}
                        y={PADDING_TOP - 40}
                        width={26}
                        height={15}
                        rx={7.5}
                        fill="var(--ms-amber)"
                      />
                      <text
                        x={x}
                        y={PADDING_TOP - 29.5}
                        textAnchor="middle"
                        className="fill-[#09090B] font-mono text-[9.5px] font-bold"
                      >
                        {meta.noteLabel}
                      </text>
                    </motion.g>
                  )}

                  {/* Arpeggio Individual Pluck Ring */}
                  {isVibrating && strumMode === 'arpeggio' && (
                    <motion.circle
                      key={`arp-${meta.stringIndex}-${strumPulseNonce}`}
                      cx={x}
                      cy={PADDING_TOP + BOARD_HEIGHT * 0.52}
                      r={6}
                      initial={{ scale: 0.6, opacity: 0.9 }}
                      animate={{ scale: 2.3, opacity: 0 }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      fill="none"
                      stroke="#FBBF24"
                      strokeWidth={2}
                      style={{ pointerEvents: 'none' }}
                    />
                  )}
                </g>
              )}

              {/* String Line / Acoustic Vibration Envelope */}
              {isVibrating ? (
                <>
                  {/* Glowing outer blur trace */}
                  <motion.path
                    d={`M ${x} ${topY} Q ${x - 6} ${midY} ${x} ${bottomY}`}
                    animate={{
                      d: [
                        `M ${x} ${topY} Q ${x - 7} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x + 7} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x - 4.5} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x + 3.5} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x} ${midY} ${x} ${bottomY}`,
                      ],
                    }}
                    transition={{ duration: 0.62, ease: 'easeOut' }}
                    fill="none"
                    stroke="url(#msStringAmber)"
                    strokeWidth={gauge + 2.4}
                    opacity={0.34}
                  />
                  {/* Core vibrating steel wire */}
                  <motion.path
                    d={`M ${x} ${topY} Q ${x - 5} ${midY} ${x} ${bottomY}`}
                    animate={{
                      d: [
                        `M ${x} ${topY} Q ${x - 5.5} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x + 5.5} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x - 3} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x + 2} ${midY} ${x} ${bottomY}`,
                        `M ${x} ${topY} Q ${x} ${midY} ${x} ${bottomY}`,
                      ],
                    }}
                    transition={{ duration: 0.58, ease: 'easeOut' }}
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth={gauge + 0.8}
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <line
                  x1={x}
                  y1={topY}
                  x2={x}
                  y2={bottomY}
                  stroke={
                    meta.muted ? 'var(--ms-border)' : 'var(--ms-text-secondary)'
                  }
                  strokeWidth={gauge}
                  opacity={meta.muted ? 0.35 : 0.78}
                />
              )}

              {/* Wide invisible touch/click target */}
              {!meta.muted && (
                <rect
                  x={x - 16}
                  y={PADDING_TOP - 28}
                  width={32}
                  height={BOARD_HEIGHT + 52}
                  fill="transparent"
                  className="cursor-pointer"
                />
              )}

              {/* Bottom String Letter & Sounding Pitch Label */}
              <text
                x={x}
                y={PADDING_TOP + BOARD_HEIGHT + 20}
                textAnchor="middle"
                className={`font-mono text-[11px] font-bold ${
                  isVibrating ? 'fill-amber' : 'fill-text-secondary'
                }`}
              >
                {STRING_LABELS[meta.stringIndex]}
              </text>
              {!meta.muted && (
                <text
                  x={x}
                  y={PADDING_TOP + BOARD_HEIGHT + 34}
                  textAnchor="middle"
                  className={`font-mono text-[9.5px] font-semibold ${
                    isVibrating ? 'fill-amber' : 'fill-text-muted'
                  }`}
                >
                  {meta.noteLabel}
                </text>
              )}
            </g>
          )
        })}

        {/* Optional Barre Span Capsule */}
        {(() => {
          const barreStrings = stringMetadata
            .filter(
              (m) =>
                (chord.isBarre || chord.difficulty === 'Barre') &&
                m.fretVal === 1 &&
                (chord.fingers[m.stringIndex] ?? 0) === 1,
            )
            .map((m) => m.stringIndex)
          if (barreStrings.length < 2) return null
          const minStr = Math.min(...barreStrings)
          const maxStr = Math.max(...barreStrings)
          const fromX = stringX(minStr)
          const toX = stringX(maxStr)
          const y = fretY(0.5)
          return (
            <motion.rect
              key={`barre-${chord.name}`}
              initial={{ scaleX: 0.4, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 0.96 }}
              transition={MOTION_SPRINGS.bouncyTap}
              x={fromX - 11}
              y={y - 10}
              width={toX - fromX + 22}
              height={20}
              rx={10}
              fill="var(--ms-amber)"
              style={{ pointerEvents: 'none' }}
            />
          )
        })()}

        {/* Spring Pop-In Finger Dots */}
        {stringMetadata.map((meta) => {
          if (meta.fretVal <= 0) return null
          const x = stringX(meta.stringIndex)
          const y = fretY(meta.fretVal - 0.5)
          const finger = chord.fingers[meta.stringIndex] ?? 0
          const isVibrating = activeSet.has(meta.stringIndex)
          return (
            <motion.g
              key={`dot-${chord.name}-${meta.stringIndex}-${meta.fretVal}`}
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{
                scale: isVibrating ? 1.24 : 1,
                opacity: 1,
              }}
              transition={MOTION_SPRINGS.bouncyTap}
              style={{ originX: `${x}px`, originY: `${y}px`, pointerEvents: 'none' }}
            >
              <circle
                cx={x}
                cy={y}
                r={12.5}
                fill="var(--ms-amber)"
                stroke="#FFFFFF"
                strokeOpacity={0.55}
                strokeWidth={1.2}
              />
              {finger > 0 && (
                <text
                  x={x}
                  y={y + 4}
                  textAnchor="middle"
                  className="fill-[#09090B] font-sans text-[11px] font-bold"
                >
                  {finger}
                </text>
              )}
            </motion.g>
          )
        })}
        {/* Directional Guitar Pick & Sweeping Light Beam for Down / Up Strum */}
        {strumPulseNonce > 0 && (strumMode === 'down' || strumMode === 'up') && (
          <motion.g
            key={`strum-sweep-${strumPulseNonce}-${strumMode}`}
            initial={{
              x:
                strumMode === 'down'
                  ? PADDING_X - 14
                  : PADDING_X + BOARD_WIDTH + 14,
              opacity: 0,
            }}
            animate={{
              x:
                strumMode === 'down'
                  ? PADDING_X + BOARD_WIDTH + 14
                  : PADDING_X - 14,
              opacity: [0, 1, 1, 0],
            }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{ pointerEvents: 'none' }}
          >
            {/* Sweeping Light Beam */}
            <rect
              x={-16}
              y={PADDING_TOP - 4}
              width={32}
              height={BOARD_HEIGHT + 8}
              rx={12}
              fill="url(#msStrumBeam)"
            />
            {/* Glowing Analog Amber Guitar Pick */}
            <g
              transform={`translate(0, ${PADDING_TOP + BOARD_HEIGHT * 0.62}) ${
                strumMode === 'up' ? 'rotate(180)' : ''
              }`}
            >
              <path
                d="M -9 -8 C -9 -14, 9 -14, 9 -8 C 9 0, 3 10, 0 13 C -3 10, -9 0, -9 -8 Z"
                fill="#F59E0B"
                stroke="#FFFFFF"
                strokeWidth={1.6}
              />
            </g>
          </motion.g>
        )}

        {/* Percussive Chuck Palm-Mute Visual Flash */}
        {strumPulseNonce > 0 && strumMode === 'chuck' && (
          <motion.rect
            key={`chuck-flash-${strumPulseNonce}`}
            x={PADDING_X - 8}
            y={PADDING_TOP + BOARD_HEIGHT * 0.56}
            width={BOARD_WIDTH + 16}
            height={16}
            rx={8}
            initial={{ opacity: 0.85, scaleX: 0.9 }}
            animate={{ opacity: 0, scaleX: 1.06 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            fill="rgba(244, 63, 94, 0.55)"
            style={{ pointerEvents: 'none' }}
          />
        )}
      </svg>
    </div>
  )
}
