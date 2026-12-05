import { motion } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { MOTION_SPRINGS } from '../../utils/designTokens'
import { CosmicUniverseCanvas } from '../canvas/CosmicUniverseCanvas'

interface SplashIntroProps {
  onComplete: () => void
}

const HARMONIC_BARS = [
  0.34, 0.62, 0.94, 0.56, 1.0, 0.72, 0.88, 0.48, 0.82, 0.58, 0.92, 0.4,
] as const

const CONCENTRIC_RINGS = [
  { sizeClass: 'h-44 w-44', delay: 0.08, borderOpacity: 'border-amber/35' },
  { sizeClass: 'h-60 w-60', delay: 0.24, borderOpacity: 'border-white/20' },
  { sizeClass: 'h-80 w-80', delay: 0.42, borderOpacity: 'border-amber/15' },
] as const

export function SplashIntro({ onComplete }: SplashIntroProps) {
  const [phase, setPhase] = useState<'obsidian' | 'prism'>('obsidian')
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  )

  const handleSkip = useCallback(() => {
    onComplete()
  }, [onComplete])

  useEffect(() => {
    const phaseTimer = window.setTimeout(() => {
      setPhase('prism')
    }, reducedMotion ? 320 : 1950)

    const doneTimer = window.setTimeout(
      onComplete,
      reducedMotion ? 750 : 3600,
    )

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        onComplete()
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearTimeout(phaseTimer)
      window.clearTimeout(doneTimer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onComplete, reducedMotion])

  const isPrismPhase = phase === 'prism'

  return (
    <motion.div
      key="melodysync-splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#09090B] text-white overflow-hidden select-none"
      role="dialog"
      aria-label="MelodySync Studio Launch Showcase"
    >
      {/* Phase 1: Obsidian Dark Cosmos */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(245,158,11,0.18),rgba(9,9,11,0.96)_66%)]" />
      <CosmicUniverseCanvas interactive={false} />

      {/* Phase 2: Sweeping Light Mode Liquid Glass Prism Wave */}
      <motion.div
        aria-hidden="true"
        initial={{ clipPath: 'circle(0% at 86% 14%)', opacity: 0 }}
        animate={
          isPrismPhase
            ? { clipPath: 'circle(165% at 86% 14%)', opacity: 1 }
            : { clipPath: 'circle(0% at 86% 14%)', opacity: 0 }
        }
        transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 76% 18%, rgba(255,255,255,0.97) 0%, rgba(248,246,240,0.96) 36%, rgba(236,245,255,0.94) 68%, rgba(247,242,231,0.98) 100%)',
        }}
      />

      {/* Specular Chromatic Prism Arc sweeping during Phase 2 */}
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.15, opacity: 0 }}
        animate={
          isPrismPhase
            ? { scale: 2.35, opacity: [0, 0.85, 0] }
            : { scale: 0.15, opacity: 0 }
        }
        transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none fixed right-8 top-8 h-96 w-96 rounded-full"
        style={{
          border: '2px solid rgba(255, 255, 255, 0.85)',
          boxShadow:
            '0 0 80px rgba(56, 189, 248, 0.45), inset 0 0 60px rgba(245, 158, 11, 0.35)',
        }}
      />

      {/* Liquid Glass Skip Button */}
      <motion.button
        type="button"
        onClick={handleSkip}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.3 }}
        whileTap={{ scale: 0.94 }}
        className={`absolute top-5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl transition-colors cursor-pointer ${
          isPrismPhase
            ? 'bg-white/70 text-zinc-900 border border-black/10 shadow-[0_8px_24px_rgba(15,23,42,0.08)] hover:bg-white'
            : 'bg-white/10 text-zinc-100 border border-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:bg-white/20'
        }`}
      >
        Skip
        <ArrowRight className="h-3.5 w-3.5" />
      </motion.button>

      {/* Center Stage Emblem */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="relative flex items-center justify-center mb-7">
          {/* Concentric Liquid Glass Specular Rings */}
          {CONCENTRIC_RINGS.map((ring, idx) => (
            <motion.div
              key={idx}
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{
                scale: isPrismPhase ? [1, 1.14, 1.04] : [0.85, 1.06, 0.96],
                opacity: isPrismPhase ? 0.55 : 0.42,
              }}
              transition={{
                delay: ring.delay,
                duration: 2.2,
                repeat: Infinity,
                repeatType: 'reverse',
                ease: 'easeInOut',
              }}
              className={`absolute rounded-full border backdrop-blur-md ${ring.sizeClass} ${
                isPrismPhase
                  ? 'border-amber-500/30 bg-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]'
                  : `${ring.borderOpacity} bg-white/[0.03]`
              }`}
            />
          ))}

          {/* Ambient Radial Aura */}
          <motion.div
            animate={{ scale: [0.92, 1.12, 0.96], opacity: [0.4, 0.78, 0.48] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute h-40 w-40 rounded-full blur-2xl"
            style={{
              background: isPrismPhase
                ? 'radial-gradient(circle, rgba(245,158,11,0.34), rgba(56,189,248,0.22), transparent 72%)'
                : 'radial-gradient(circle, rgba(245,158,11,0.38), rgba(245,158,11,0.08), transparent 72%)',
            }}
          />

          {/* Liquid Glass Emblem Frame + Tuna Bot */}
          <motion.div
            initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={MOTION_SPRINGS.bouncyTap}
            className={`relative flex h-28 w-28 items-center justify-center rounded-[30px] backdrop-blur-2xl border transition-colors duration-700 ${
              isPrismPhase
                ? 'bg-white/75 border-white shadow-[0_18px_48px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,1)]'
                : 'bg-zinc-900/75 border-amber/35 shadow-[0_18px_50px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]'
            }`}
          >
            <img
              src="/tuna_bot.png"
              alt="MelodySync Studio Mascot"
              className="h-20 w-20 object-contain drop-shadow-[0_6px_16px_rgba(245,158,11,0.35)]"
            />
          </motion.div>
        </div>

        {/* Harmonic Frequency Equalizer Wave */}
        <div
          className="flex h-11 items-center gap-1.5 mb-5"
          aria-hidden="true"
        >
          {HARMONIC_BARS.map((peak, idx) => (
            <motion.span
              key={idx}
              initial={{ scaleY: 0.18, opacity: 0 }}
              animate={{
                scaleY: [0.22, peak, 0.38, peak * 0.82, 0.25],
                opacity: 1,
              }}
              transition={{
                delay: idx * 0.045,
                duration: 1.5,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="w-1.5 origin-center rounded-full"
              style={{
                height: '38px',
                background: isPrismPhase
                  ? 'linear-gradient(180deg, #D97706 0%, #0EA5E9 100%)'
                  : 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)',
                boxShadow: isPrismPhase
                  ? '0 0 12px rgba(217,119,6,0.3)'
                  : '0 0 14px rgba(245,158,11,0.45)',
              }}
            />
          ))}
        </div>

        {/* Studio Typography */}
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14, ...MOTION_SPRINGS.studioCard }}
          className={`font-display text-3xl sm:text-5xl font-bold tracking-tight transition-colors duration-700 ${
            isPrismPhase ? 'text-zinc-950' : 'text-white'
          }`}
        >
          Melody<span className="text-amber-500">Sync</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.45 }}
          className={`mt-2.5 text-xs uppercase tracking-[0.28em] font-semibold transition-colors duration-700 ${
            isPrismPhase ? 'text-zinc-600' : 'text-zinc-400'
          }`}
        >
          TUNE • GROOVE • CREATE
        </motion.p>

        {/* Phase Pill */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.36, duration: 0.4 }}
          className={`mt-5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-semibold backdrop-blur-xl border transition-all duration-700 ${
            isPrismPhase
              ? 'bg-white/75 border-white text-zinc-800 shadow-[0_8px_24px_rgba(15,23,42,0.08)]'
              : 'bg-white/[0.06] border-amber/30 text-amber-300 shadow-[0_8px_24px_rgba(0,0,0,0.4)]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span>
            {isPrismPhase
              ? 'Liquid Glass Acoustic Workspace'
              : 'Initializing Zero-Lag Audio Engine'}
          </span>
        </motion.div>
      </div>

      {/* Bottom Progress Rail */}
      <div className="pointer-events-none absolute bottom-8 left-1/2 w-56 -translate-x-1/2 z-20">
        <div
          className={`h-1.5 w-full overflow-hidden rounded-full backdrop-blur-md transition-colors duration-700 ${
            isPrismPhase ? 'bg-black/10' : 'bg-white/15'
          }`}
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: reducedMotion ? 0.72 : 3.5,
              ease: 'linear',
            }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-sky-400"
          />
        </div>
      </div>
    </motion.div>
  )
}
