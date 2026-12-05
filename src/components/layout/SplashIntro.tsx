import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { MOTION_SPRINGS } from '../../utils/designTokens'
import { CosmicUniverseCanvas } from '../canvas/CosmicUniverseCanvas'

interface SplashIntroProps {
  onComplete: () => void
}

const HARMONIC_BARS = [0.42, 0.78, 1.0, 0.65, 0.92, 0.54, 0.86, 0.48, 0.72, 0.36] as const

export function SplashIntro({ onComplete }: SplashIntroProps) {
  const handleSkip = useCallback(() => {
    onComplete()
  }, [onComplete])

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const timeoutMs = reduced ? 450 : 1400
    const timer = window.setTimeout(onComplete, timeoutMs)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        onComplete()
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onComplete])

  return (
    <motion.div
      key="melodysync-splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas text-text-primary overflow-hidden select-none"
    >
      <CosmicUniverseCanvas interactive={false} />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Orbital Glow Ring + Tuna Bot Emblem */}
        <motion.div
          initial={{ scale: 0.65, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={MOTION_SPRINGS.bouncyTap}
          className="relative flex h-32 w-32 items-center justify-center"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 rounded-full border border-amber/35"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(245,158,11,0.38), rgba(245,158,11,0.03) 45%, transparent 75%, rgba(245,158,11,0.38))',
              maskImage: 'radial-gradient(circle, transparent 60%, black 62%)',
              WebkitMaskImage: 'radial-gradient(circle, transparent 60%, black 62%)',
            }}
          />

          <motion.div
            animate={{ y: [-4, 4, -4] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="h-24 w-24 rounded-full studio-card-elevated border border-amber/40 p-3 flex items-center justify-center shadow-2xl gpu-layer"
          >
            <img
              src="/tuna_bot.png"
              alt="MelodySync Tuna"
              className="h-full w-full object-contain"
            />
          </motion.div>
        </motion.div>

        {/* Spring-Animated Harmonic Frequency Wave */}
        <div
          aria-hidden="true"
          className="mt-7 flex h-10 items-center justify-center gap-1.5"
        >
          {HARMONIC_BARS.map((amplitude, idx) => (
            <motion.span
              key={idx}
              initial={{ scaleY: 0.15, opacity: 0 }}
              animate={{
                scaleY: [0.25, amplitude, 0.35, amplitude * 0.85],
                opacity: 1,
              }}
              transition={{
                scaleY: {
                  duration: 0.95,
                  repeat: Infinity,
                  repeatType: 'mirror',
                  delay: idx * 0.055,
                  ease: 'easeInOut',
                },
                opacity: { duration: 0.25, delay: idx * 0.03 },
              }}
              className="w-1.5 h-8 rounded-full bg-gradient-to-t from-amber/50 via-amber to-amber-200 origin-center gpu-layer"
            />
          ))}
        </div>

        {/* Studio Wordmark */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...MOTION_SPRINGS.studioCard, delay: 0.15 }}
          className="mt-5"
        >
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-text-primary">
            MelodySync
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm font-medium tracking-[0.2em] uppercase text-amber">
            Tune • Groove • Create
          </p>
        </motion.div>
      </div>

      {/* Subtle Skip Button */}
      <motion.button
        type="button"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.85 }}
        whileHover={{ opacity: 1, scale: 1.03 }}
        whileTap={{ scale: 0.95 }}
        transition={{ delay: 0.2 }}
        onClick={handleSkip}
        className="relative z-10 mt-10 inline-flex items-center gap-1.5 rounded-full studio-card-elevated px-4 py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
      >
        <span>Skip Intro</span>
        <ArrowRight className="h-3.5 w-3.5 text-amber" />
      </motion.button>
    </motion.div>
  )
}

