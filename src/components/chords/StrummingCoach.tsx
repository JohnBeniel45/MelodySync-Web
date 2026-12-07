import { motion } from 'framer-motion'
import { ArrowDown, ArrowUp, Pause, Play, Sparkles, X } from 'lucide-react'
import {
  STRUMMING_PATTERNS,
  type StrumStrokeType,
  type StrummingPattern,
} from '../../data/strummingPatterns'
import { MOTION_SPRINGS } from '../../utils/designTokens'

interface StrummingCoachProps {
  selectedPattern: StrummingPattern
  onSelectPattern: (pattern: StrummingPattern) => void
  bpm: number
  onBpmChange: (nextBpm: number) => void
  isPracticing: boolean
  onTogglePractice: () => void
  activeStepIndex: number | null
  activeStroke: StrumStrokeType | null
}

function renderStrokeBadge(stroke: StrumStrokeType, accent?: boolean) {
  if (stroke === 'D') {
    return (
      <span className="inline-flex items-center gap-0.5 font-bold">
        <ArrowDown className="h-3 w-3" />
        {accent ? 'D>' : 'DN'}
      </span>
    )
  }
  if (stroke === 'U') {
    return (
      <span className="inline-flex items-center gap-0.5 font-bold">
        <ArrowUp className="h-3 w-3" />
        UP
      </span>
    )
  }
  if (stroke === 'X') {
    return (
      <span className="inline-flex items-center gap-0.5 font-bold">
        <X className="h-3 w-3" />
        CHK
      </span>
    )
  }
  return <span className="opacity-55 font-medium">•</span>
}

export function StrummingCoach({
  selectedPattern,
  onSelectPattern,
  bpm,
  onBpmChange,
  isPracticing,
  onTogglePractice,
  activeStepIndex,
  activeStroke,
}: StrummingCoachProps) {
  const wristOffsetY =
    activeStroke === 'D'
      ? 11
      : activeStroke === 'U'
        ? -11
        : activeStroke === 'X'
          ? 3
          : activeStepIndex !== null
            ? activeStepIndex % 2 === 0
              ? 6
              : -6
            : 0

  const wristRotate =
    activeStroke === 'D'
      ? 14
      : activeStroke === 'U'
        ? -14
        : activeStroke === 'X'
          ? -4
          : 0

  return (
    <div className="space-y-2.5">
      {/* Header Row: Pattern Name + Practice Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-3.5 w-3.5 text-amber shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Strum Coach
          </span>
          <span className="hidden sm:inline-block rounded-full liquid-glass-pill px-2 py-0.5 font-mono text-[10px] font-semibold text-amber">
            {selectedPattern.timeSignature} • {selectedPattern.shorthand}
          </span>
        </div>

        <button
          type="button"
          onClick={onTogglePractice}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold shadow-sm transition cursor-pointer ${
            isPracticing
              ? 'bg-rose-500 text-white'
              : 'bg-amber text-[#09090B] hover:brightness-105'
          }`}
        >
          {isPracticing ? (
            <>
              <Pause className="h-3 w-3" />
              Stop Loop
            </>
          ) : (
            <>
              <Play className="h-3 w-3" />
              Practice Pattern
            </>
          )}
        </button>
      </div>

      {/* Curated Pattern Selector Pills */}
      <div className="flex flex-wrap gap-1.5">
        {STRUMMING_PATTERNS.map((pattern) => {
          const active = pattern.id === selectedPattern.id
          return (
            <button
              key={pattern.id}
              type="button"
              onClick={() => onSelectPattern(pattern)}
              className={`relative rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-[#09090B]'
                  : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="strumming-pattern-pill"
                  transition={MOTION_SPRINGS.liquidDock}
                  className="absolute inset-0 rounded-full bg-amber shadow-sm"
                />
              )}
              <span className="relative z-10">{pattern.shortLabel}</span>
            </button>
          )
        })}
      </div>

      {/* Animated Subdivision Beat Strip + 60fps Wrist/Pick Guide */}
      <div className="flex items-center gap-2.5">
        <div
          className={`flex-1 grid gap-1.5 sm:gap-1 ${
            selectedPattern.steps.length === 6
              ? 'grid-cols-3 sm:grid-cols-6'
              : 'grid-cols-4 sm:grid-cols-8'
          }`}
        >
          {selectedPattern.steps.map((step, idx) => {
            const isCurrent = activeStepIndex === idx
            const isGhost = step.stroke === '-'
            const isChuck = step.stroke === 'X'

            return (
              <div
                key={`${selectedPattern.id}-${idx}`}
                className={`relative flex flex-col items-center justify-center rounded-xl py-1.5 px-0.5 border text-[10px] transition-all ${
                  isCurrent
                    ? isChuck
                      ? 'bg-rose-500/20 border-rose-500 text-rose-400 scale-105 shadow-sm'
                      : 'bg-amber text-[#09090B] border-amber scale-105 shadow-sm'
                    : isGhost
                      ? 'bg-surface/40 border-glass-border text-text-muted opacity-65'
                      : 'liquid-glass-pill text-text-primary'
                }`}
              >
                <span className="font-mono text-[9px] font-bold opacity-75">
                  {step.beatLabel}
                </span>
                <span className="mt-0.5 leading-none">
                  {renderStrokeBadge(step.stroke, step.accent)}
                </span>
              </div>
            )
          })}
        </div>

        {/* 60fps Animated Pick & Wrist Motion Indicator */}
        <div
          className="hidden sm:flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl liquid-glass-pill relative overflow-hidden"
          title="Live Wrist & Pick Direction"
        >
          <motion.div
            animate={{ y: wristOffsetY, rotate: wristRotate }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="flex items-center justify-center"
          >
            <svg width="18" height="20" viewBox="0 0 20 22" aria-hidden="true">
              <path
                d="M 2 6 C 2 1, 18 1, 18 6 C 18 13, 12 19, 10 21 C 8 19, 2 13, 2 6 Z"
                fill={
                  activeStroke === 'X'
                    ? '#F43F5E'
                    : activeStroke === '-'
                      ? 'rgba(161, 161, 170, 0.45)'
                      : '#F59E0B'
                }
              />
            </svg>
          </motion.div>
        </div>
      </div>

      {/* Compact BPM Tempo Slider (60 - 160 BPM) */}
      <div className="flex items-center gap-3 pt-0.5">
        <span className="font-mono text-[11px] font-bold text-text-secondary shrink-0">
          {bpm} BPM
        </span>
        <input
          type="range"
          min={60}
          max={160}
          step={2}
          value={bpm}
          onChange={(e) => onBpmChange(Number(e.target.value))}
          aria-label="Strumming pattern tempo BPM"
          className="w-full accent-amber cursor-pointer"
        />
      </div>
    </div>
  )
}

