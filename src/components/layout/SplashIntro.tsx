import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { MOTION_SPRINGS } from '../../utils/designTokens'
import { CosmicUniverseCanvas } from '../canvas/CosmicUniverseCanvas'

interface SplashIntroProps {
  onComplete: () => void
}

interface FeatureBeat {
  id: string
  title: string
  startCorner: { xFactor: number; yFactor: number }
  endCorner: { xFactor: number; yFactor: number }
  accent: 'amber' | 'indigo' | 'emerald'
}

const FEATURE_BEATS: FeatureBeat[] = [
  {
    id: 'tuner',
    title: 'Tune your Guitar',
    startCorner: { xFactor: -1, yFactor: -1 },
    endCorner: { xFactor: 1, yFactor: -0.82 },
    accent: 'emerald',
  },
  {
    id: 'chords',
    title: 'Chord Library',
    startCorner: { xFactor: 1, yFactor: -0.82 },
    endCorner: { xFactor: -1, yFactor: 0.92 },
    accent: 'amber',
  },
  {
    id: 'metronome',
    title: 'Metronome',
    startCorner: { xFactor: -1, yFactor: 0.92 },
    endCorner: { xFactor: 1, yFactor: -0.98 },
    accent: 'indigo',
  },
  {
    id: 'tuna-ai',
    title: 'Tuna AI',
    startCorner: { xFactor: 1, yFactor: -0.98 },
    endCorner: { xFactor: -1, yFactor: -0.86 },
    accent: 'amber',
  },
  {
    id: 'vault',
    title: 'Song Idea Vault',
    startCorner: { xFactor: -1, yFactor: -0.86 },
    endCorner: { xFactor: 1, yFactor: 0.88 },
    accent: 'amber',
  },
]

const SPARK_POSITIONS = [
  { x: -135, y: -68, delay: 0.06 },
  { x: 140, y: -60, delay: 0.12 },
  { x: -115, y: 74, delay: 0.16 },
  { x: 128, y: 66, delay: 0.2 },
] as const

const CHANGA_FONT = { fontFamily: "'Changa One', sans-serif" } as const

export function SplashIntro({ onComplete }: SplashIntroProps) {
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  )

  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }))

  // stageIndex:
  // 0..2 = Act 1 Deep True-Dark Mode
  // 3..4 = Act 2 Luminous Daylight Prism Light Mode
  // 5    = Act 3 MelodySync Grand Finale
  // 6    = Transparent Zoom-Through into live Guitar Tuner underneath
  const [stageIndex, setStageIndex] = useState(() => (reducedMotion ? 5 : 0))

  const handleSkip = useCallback(() => {
    onComplete()
  }, [onComplete])

  useEffect(() => {
    const onResize = () =>
      setViewport({ vw: window.innerWidth, vh: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const timers: number[] = []

    if (reducedMotion) {
      timers.push(window.setTimeout(() => setStageIndex(6), 520))
      timers.push(window.setTimeout(onComplete, 920))
    } else {
      const scheduleMs = [1020, 2040, 3060, 4120, 5140]
      scheduleMs.forEach((ms, idx) => {
        timers.push(window.setTimeout(() => setStageIndex(idx + 1), ms))
      })
      timers.push(window.setTimeout(() => setStageIndex(6), 6220))
      timers.push(window.setTimeout(onComplete, 6860))
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        onComplete()
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onComplete, reducedMotion])

  const isLightAct = stageIndex >= 3 && stageIndex <= 4
  const isFinale = stageIndex >= 5
  const isZoomingThrough = stageIndex === 6
  const activeBeat = stageIndex < 5 ? FEATURE_BEATS[stageIndex] : null

  // Viewport-clamped perimeter coordinates (safe for 360px phones, tablets & desktop)
  const perimeterX = Math.min(viewport.vw * 0.32, 220)
  const perimeterY = Math.min(viewport.vh * 0.21, 136)

  return (
    <motion.div
      key="melodysync-commercial-splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden select-none ${
        isZoomingThrough ? 'pointer-events-none' : ''
      }`}
      role="dialog"
      aria-label="MelodySync Studio Launch"
    >
      {/* Background Backdrop Layer */}
      <motion.div
        aria-hidden="true"
        animate={{ opacity: isZoomingThrough ? 0 : 1 }}
        transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050609] via-[#07090E] to-[#090B10]"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(91,124,250,0.09),transparent_48%),radial-gradient(circle_at_85%_85%,rgba(52,199,138,0.06),transparent_45%)]" />
        <CosmicUniverseCanvas interactive={false} />

        {/* Act 2: Celestial Iris & Luminous Daylight Prism Sweep */}
        <motion.div
          initial={{ clipPath: 'circle(0% at 86% 14%)', opacity: 0 }}
          animate={
            isLightAct
              ? { clipPath: 'circle(165% at 86% 14%)', opacity: 1 }
              : { clipPath: 'circle(0% at 86% 14%)', opacity: 0 }
          }
          transition={{ duration: 0.96, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 74% 18%, #FFFFFF 0%, #F9F7F2 42%, #EEF4FF 76%, #F6F3EC 100%)',
          }}
        />

        {/* Shimmering Prismatic Dispersion Rim */}
        <motion.div
          initial={{ scale: 0.1, opacity: 0 }}
          animate={
            isLightAct
              ? { scale: 2.8, opacity: [0, 0.9, 0] }
              : { scale: 0.1, opacity: 0 }
          }
          transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
          className="absolute right-8 top-8 h-96 w-96 rounded-full"
          style={{
            border: '2.5px solid rgba(255, 255, 255, 0.85)',
            boxShadow:
              '0 0 70px rgba(91, 124, 250, 0.45), 0 0 110px rgba(229, 154, 60, 0.35), inset 0 0 48px rgba(56, 189, 248, 0.32)',
          }}
        />
      </motion.div>

      {/* Unobtrusive Liquid Glass Skip Pill */}
      <motion.button
        type="button"
        onClick={handleSkip}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: isZoomingThrough ? 0 : 1, y: 0 }}
        transition={{ duration: 0.28 }}
        whileTap={{ scale: 0.94 }}
        className={`absolute top-5 right-5 z-30 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl shadow-lg transition-colors cursor-pointer ${
          isLightAct
            ? 'bg-white/80 border border-black/10 text-[#16181D] hover:bg-white'
            : 'bg-white/10 border border-white/20 text-[#F4F1EA] hover:bg-white/20'
        }`}
      >
        Skip
        <ArrowRight className="h-3.5 w-3.5" />
      </motion.button>

      {/* Main Showcase Stage */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center min-h-[300px] w-full max-w-4xl">
        <AnimatePresence mode="wait">
          {/* Acts 1 & 2: Bare Changa One Headlines ONLY (no subtitles, no pill boxes) */}
          {!isFinale && activeBeat && (
            <motion.div
              key={activeBeat.id}
              initial={{ opacity: 0, scale: 0.9, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.07, y: -12 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center justify-center"
            >
              {/* Concentric Harmonic Ring */}
              <motion.div
                initial={{ scale: 0.72, opacity: 0.5 }}
                animate={{ scale: 1.48, opacity: 0 }}
                transition={{ duration: 0.98, ease: 'easeOut' }}
                aria-hidden="true"
                className={`pointer-events-none absolute h-44 w-44 sm:h-56 sm:w-56 rounded-full border-2 ${
                  activeBeat.accent === 'emerald'
                    ? 'border-[#34C78A]/45'
                    : activeBeat.accent === 'indigo'
                      ? 'border-[#5B7CFA]/45'
                      : 'border-[#E59A3C]/45'
                }`}
              />

              {/* Borderless Waving Tuna Bot on Viewport-Clamped Perimeter */}
              <motion.div
                initial={{
                  x: activeBeat.startCorner.xFactor * perimeterX,
                  y: activeBeat.startCorner.yFactor * perimeterY,
                  opacity: 0,
                  scale: 0.82,
                }}
                animate={{
                  x: activeBeat.endCorner.xFactor * perimeterX,
                  y: activeBeat.endCorner.yFactor * perimeterY,
                  opacity: 1,
                  scale: 1,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 52,
                  damping: 18,
                  mass: 1.35,
                }}
                className="pointer-events-none absolute z-20 flex items-start"
              >
                <motion.div
                  animate={{
                    rotate: [-8, 12, -6, 10, 0],
                    y: [0, -7, 0],
                  }}
                  transition={{
                    rotate: { duration: 0.95, ease: 'easeInOut' },
                    y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="relative"
                >
                  <img
                    src="/tuna_bot.png"
                    alt=""
                    className="h-20 w-20 sm:h-28 sm:w-28 object-contain drop-shadow-[0_18px_34px_rgba(229,154,60,0.44)]"
                  />

                  <motion.span
                    initial={{ opacity: 0, scale: 0.65, y: 6 }}
                    animate={{
                      opacity: [0, 1, 1, 0],
                      scale: [0.65, 1.06, 1, 0.9],
                      y: [6, -2, -4, -10],
                    }}
                    transition={{ duration: 0.95, ease: 'easeOut' }}
                    className={`absolute -top-2 -right-7 rounded-full px-2 py-0.5 text-[11px] font-bold shadow-md backdrop-blur-md ${
                      isLightAct
                        ? 'bg-white/90 text-[#16181D] border border-black/10'
                        : 'bg-[#181B23]/90 text-[#F4F1EA] border border-[#E59A3C]/45'
                    }`}
                  >
                    Hi! 👋
                  </motion.span>
                </motion.div>
              </motion.div>

              {/* Pure Bare Floating Changa One Title */}
              <h2
                style={{
                  ...CHANGA_FONT,
                  fontSize: 'clamp(2.25rem, 8vw, 5.5rem)',
                }}
                className={`tracking-wide leading-[1.04] ${
                  isLightAct
                    ? 'text-[#16181D] drop-shadow-[0_10px_28px_rgba(22,24,29,0.14)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F4F1EA] to-[#E59A3C] bg-clip-text text-transparent drop-shadow-[0_12px_34px_rgba(0,0,0,0.85)]'
                }`}
              >
                {activeBeat.title}
              </h2>
            </motion.div>
          )}

          {/* Act 3: Bare Changa One Finale + Tuna + Transparent Zoom-Through */}
          {isFinale && (
            <motion.div
              key="finale-melodysync"
              initial={{ opacity: 0, scale: 0.86 }}
              animate={
                isZoomingThrough
                  ? { opacity: 0, scale: 2.6 }
                  : { opacity: 1, scale: 1 }
              }
              transition={
                isZoomingThrough
                  ? { duration: 0.64, ease: [0.22, 1, 0.36, 1] }
                  : MOTION_SPRINGS.studioCard
              }
              className="relative flex flex-col items-center"
            >
              {!isZoomingThrough &&
                SPARK_POSITIONS.map((sp, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0.5 }}
                    animate={{
                      x: sp.x,
                      y: sp.y,
                      opacity: [0, 1, 0],
                      scale: 1.4,
                    }}
                    transition={{
                      delay: sp.delay,
                      duration: 1.0,
                      ease: 'easeOut',
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute text-[#E59A3C] text-xl font-bold"
                  >
                    {idx % 2 === 0 ? '♪' : '♫'}
                  </motion.span>
                ))}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                <motion.div
                  initial={{ x: -90, y: -48, rotate: -360, scale: 0.7 }}
                  animate={{ x: 0, y: 0, rotate: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 56,
                    damping: 17,
                    mass: 1.25,
                  }}
                >
                  <img
                    src="/tuna_bot.png"
                    alt="MelodySync"
                    className="h-20 w-20 sm:h-28 sm:w-28 object-contain drop-shadow-[0_18px_36px_rgba(229,154,60,0.48)]"
                  />
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.14, duration: 0.48 }}
                  style={{
                    ...CHANGA_FONT,
                    fontSize: 'clamp(2.5rem, 8.5vw, 5.5rem)',
                  }}
                  className="tracking-wide text-[#F4F1EA] drop-shadow-[0_12px_34px_rgba(0,0,0,0.85)]"
                >
                  Melody<span className="text-[#E59A3C]">Sync</span>
                </motion.h1>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subtle Bottom Progress Rail */}
      <motion.div
        animate={{ opacity: isZoomingThrough ? 0 : 1 }}
        transition={{ duration: 0.25 }}
        className="pointer-events-none absolute bottom-8 left-1/2 w-48 sm:w-56 -translate-x-1/2 z-20"
      >
        <div
          className={`h-1.5 w-full overflow-hidden rounded-full backdrop-blur-md transition-colors duration-500 ${
            isLightAct ? 'bg-black/10' : 'bg-white/15'
          }`}
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: reducedMotion ? 0.88 : 6.75,
              ease: 'linear',
            }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#E59A3C] via-[#F4F1EA] to-[#5B7CFA]"
          />
        </div>
      </motion.div>
    </motion.div>
  )
}
