import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import {
  Flame,
  Gauge,
  Heart,
  RotateCcw,
  SlidersVertical,
  Sparkles,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useTunaBuddy } from '../../hooks/useTunaBuddy'
import type { StreakStatusMode, TunaMood } from '../../types/melodysync'
import { MOTION_SPRINGS } from '../../utils/designTokens'

export function TunaBotBadge({ label = 'Tuna Ready' }: { label?: string }) {
  return (
    <motion.div
      animate={{ y: [-2.5, 2.5, -2.5] }}
      transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      className="inline-flex items-center gap-2 rounded-full studio-card-elevated px-3 py-1.5 gpu-layer max-w-[155px]"
    >
      <img
        src="/tuna_bot.png"
        alt="Tuna Bot"
        className="h-6 w-6 rounded-full object-contain shrink-0"
      />
      <span className="text-xs font-semibold text-text-primary truncate">{label}</span>
    </motion.div>
  )
}

interface PracticePrompt {
  label: string
  route: '/tuner' | '/chords' | '/metronome' | '/aicoach'
  mood: TunaMood
  reaction: string
}

const PRACTICE_PROMPTS: PracticePrompt[] = [
  {
    label: 'Warm up: C → G → Am → F at 88 BPM',
    route: '/chords',
    mood: 'EXCITED',
    reaction: 'Great choice! Try slow clean transitions between C, G, Am, and F.',
  },
  {
    label: 'Check E2–E4 intonation in Guitar Tuner',
    route: '/tuner',
    mood: 'FOCUSED',
    reaction: 'Pluck each open string softly and lock every needle into green!',
  },
  {
    label: 'Lock 120 BPM 4/4 pocket drill',
    route: '/metronome',
    mood: 'FOCUSED',
    reaction: 'Count 1-2-3-4 aloud with the accented downbeat click!',
  },
]

function resolveVisualMood(
  streakModalStatus: StreakStatusMode | null,
  streakCount: number,
  bubbleMood: TunaMood,
): {
  label: string
  borderClass: string
  badgeClass: string
  streakTone: StreakStatusMode
} {
  if (streakModalStatus === 'ANGRY') {
    return {
      label: 'Mad • Practice Now',
      borderClass: 'border-error/70',
      badgeClass: 'bg-error/15 text-error border-error/35',
      streakTone: 'ANGRY',
    }
  }
  if (streakModalStatus === 'HAPPY' || streakCount >= 2) {
    return {
      label: `${bubbleMood === 'EXCITED' ? 'Hyped' : 'Happy'} • ${streakCount}d Streak`,
      borderClass: 'border-amber/75',
      badgeClass: 'bg-amber-soft text-amber border-amber/35',
      streakTone: 'HAPPY',
    }
  }
  return {
    label:
      bubbleMood === 'FOCUSED'
        ? 'Focus'
        : bubbleMood === 'EXCITED'
          ? 'Hyped'
          : bubbleMood === 'CHEER'
            ? 'Buddy'
            : 'Normal',
    borderClass: bubbleMood === 'EXCITED' ? 'border-live/60' : 'border-amber/50',
    badgeClass:
      bubbleMood === 'EXCITED'
        ? 'bg-live/15 text-live border-live/35'
        : 'bg-surface-elevated text-amber border-rim',
    streakTone: 'NORMAL',
  }
}

export function FloatingTunaMascot() {
  const location = useLocation()
  const navigate = useNavigate()
  const { profile, streakModalStatus } = useAuth()
  const { bubble, react, dismissBubble } = useTunaBuddy()

  const constraintsRef = useRef<HTMLDivElement | null>(null)
  const didDragRef = useRef(false)

  const [isOpen, setIsOpen] = useState(false)
  const [dragKey, setDragKey] = useState(0)
  const [hasMoved, setHasMoved] = useState(false)
  const spinControls = useAnimationControls()

  const streakCount = profile?.streak_count ?? 1

  const moodMeta = useMemo(
    () => resolveVisualMood(streakModalStatus, streakCount, bubble.mood),
    [streakModalStatus, streakCount, bubble.mood],
  )

  // Hide floating mascot inside AI Coach screen where Tuna already leads the header/stage
  if (location.pathname === '/aicoach') {
    return null
  }

  const handlePetAndSpin = () => {
    react('HAPPY', 'Wheee! Keep those strings ringing!')
    void spinControls.start({
      rotateY: [0, 360],
      y: [0, -14, 0],
      scale: [1, 1.12, 1],
      transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
    })
  }

  const handleResetPosition = () => {
    setHasMoved(false)
    setDragKey((prev) => prev + 1)
  }

  const handlePromptClick = (item: PracticePrompt) => {
    react(item.mood, item.reaction)
    setIsOpen(false)
    navigate(item.route)
  }

  return (
    <div
      ref={constraintsRef}
      className="pointer-events-none fixed inset-3 z-40"
      aria-live="polite"
    >
      <motion.div
        key={dragKey}
        drag
        dragConstraints={constraintsRef}
        dragMomentum={false}
        dragElastic={0.14}
        onDragStart={() => {
          didDragRef.current = true
          setHasMoved(true)
        }}
        onDragEnd={() => {
          window.setTimeout(() => {
            didDragRef.current = false
          }, 90)
        }}
        className="pointer-events-auto fixed bottom-20 right-4 md:bottom-6 md:right-6 flex flex-col items-end gap-2.5 touch-none select-none"
      >
        {/* Quick-Tip Popover */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="tuna-popover"
              initial={{ opacity: 0, y: 12, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.92 }}
              transition={MOTION_SPRINGS.studioCard}
              className="w-[292px] sm:w-[312px] rounded-[24px] studio-card backdrop-blur-2xl p-4 shadow-2xl gpu-layer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-full studio-card-elevated border border-amber/40 p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src="/tuna_bot.png"
                      alt="Tuna Bot"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-text-primary">Tuna</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${moodMeta.badgeClass}`}
                      >
                        {moodMeta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-0.5 inline-flex items-center gap-1">
                      <Flame className="h-3 w-3 text-amber" />
                      {moodMeta.streakTone === 'ANGRY'
                        ? 'Streak broken—let’s tune up now!'
                        : `${streakCount}-day practice streak active`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {hasMoved && (
                    <button
                      type="button"
                      onClick={handleResetPosition}
                      title="Dock Tuna back to corner"
                      className="h-7 w-7 rounded-full studio-card-elevated flex items-center justify-center text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close Tuna popover"
                    className="h-7 w-7 rounded-full studio-card-elevated flex items-center justify-center text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs text-text-secondary leading-relaxed">
                {moodMeta.streakTone === 'ANGRY'
                  ? 'My digital strings went flat while you were away! Run a quick 2-minute tuner or chord session.'
                  : bubble.message}
              </p>

              {/* Practice Prompts */}
              <div className="mt-3 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Practice Prompts
                </p>
                {PRACTICE_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handlePromptClick(item)}
                    className="w-full text-left rounded-xl studio-card-elevated px-3 py-2 text-xs font-medium text-text-primary hover:border-amber/50 transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Quick Navigation + Pet */}
              <div className="mt-3.5 pt-3 border-t border-rim flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={handlePetAndSpin}
                  className="inline-flex items-center gap-1 rounded-full studio-card-elevated px-2.5 py-1.5 text-[11px] font-semibold text-text-primary hover:border-error/50 cursor-pointer"
                >
                  <Heart className="h-3 w-3 text-error" />
                  <span>Pet</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      navigate('/tuner')
                    }}
                    className="inline-flex items-center gap-1 rounded-full studio-card-elevated px-2.5 py-1.5 text-[11px] font-semibold text-text-primary hover:border-amber/50 cursor-pointer"
                  >
                    <SlidersVertical className="h-3 w-3 text-amber" />
                    <span>Tuner</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      navigate('/metronome')
                    }}
                    className="inline-flex items-center gap-1 rounded-full studio-card-elevated px-2.5 py-1.5 text-[11px] font-semibold text-text-primary hover:border-amber/50 cursor-pointer"
                  >
                    <Gauge className="h-3 w-3 text-amber" />
                    <span>Tempo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      navigate('/aicoach')
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-cta-bg text-cta-text px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Chat</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Row: Auto-Dismissing Speech Pill + Draggable Tuna Orb */}
        <div className="flex items-center gap-2.5">
          <AnimatePresence>
            {!isOpen && bubble.showBubble && (
              <motion.div
                key={`pill-${bubble.eventNonce}`}
                initial={{ opacity: 0, x: 14, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 10, scale: 0.9 }}
                transition={MOTION_SPRINGS.studioCard}
                className="max-w-[205px] rounded-2xl studio-card backdrop-blur-xl px-3 py-2 shadow-xl flex items-start gap-2 gpu-layer"
              >
                <button
                  type="button"
                  onClick={() => setIsOpen(true)}
                  className="flex-1 text-left cursor-pointer"
                >
                  <p className="text-[10px] font-bold text-amber uppercase tracking-wide">
                    {moodMeta.label}
                  </p>
                  <p className="text-[11px] text-text-primary leading-snug mt-0.5">
                    {bubble.message}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={dismissBubble}
                  aria-label="Dismiss Tuna tip"
                  className="text-text-muted hover:text-text-primary cursor-pointer pt-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            aria-label="Open Tuna Bot Studio Companion"
            animate={spinControls}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.91 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={() => {
              if (didDragRef.current) return
              setIsOpen((prev) => !prev)
            }}
            className={`relative h-[60px] w-[60px] rounded-full studio-card-elevated border-2 ${moodMeta.borderClass} shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing gpu-layer`}
          >
            <motion.img
              src="/tuna_bot.png"
              alt="Tuna Bot"
              animate={{
                y: [-2.5, 2.5, -2.5],
                rotate: moodMeta.streakTone === 'ANGRY' ? [-5, 5, -5] : [-2, 2, -2],
              }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="h-11 w-11 object-contain pointer-events-none"
            />
            <span
              className={`absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-canvas ${
                moodMeta.streakTone === 'ANGRY'
                  ? 'bg-error'
                  : moodMeta.streakTone === 'HAPPY'
                    ? 'bg-amber'
                    : 'bg-live'
              }`}
            />
          </motion.button>
        </div>
      </motion.div>
    </div>
  )
}
