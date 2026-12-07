import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'
import { createPortal } from 'react-dom'
import type { ThemeMode } from '../../types/melodysync'

interface ThemeTransitionOverlayProps {
  wave: {
    id: number
    x: number
    y: number
    toTheme: ThemeMode
  } | null
}

const SPARK_COUNT = 20

export function ThemeTransitionOverlay({ wave }: ThemeTransitionOverlayProps) {
  const sparks = useMemo(
    () =>
      Array.from({ length: SPARK_COUNT }, (_, idx) => {
        const angle = (idx / SPARK_COUNT) * Math.PI * 2 + (idx % 2) * 0.2
        const dist = 160 + (idx % 4) * 95
        return {
          id: idx,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist,
          size: 4 + (idx % 3) * 2.5,
          delay: (idx % 4) * 0.035,
        }
      }),
    [],
  )

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {wave && (
        <motion.div
          key={wave.id}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
        >
          {/* Primary Celestial Iris Shockwave */}
          <motion.div
            initial={{ scale: 0.04, opacity: 0.95 }}
            animate={{ scale: 3.6, opacity: 0 }}
            transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: wave.x,
              top: wave.y,
              width: '120vmax',
              height: '120vmax',
              marginLeft: '-60vmax',
              marginTop: '-60vmax',
              background:
                wave.toTheme === 'dark'
                  ? 'radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(24,24,28,0.48) 32%, rgba(9,9,11,0.64) 55%, rgba(9,9,11,0) 76%)'
                  : 'radial-gradient(circle, rgba(255,243,204,0.68) 0%, rgba(125,211,252,0.36) 34%, rgba(249,247,242,0.22) 55%, rgba(249,247,242,0) 74%)',
            }}
            className="absolute rounded-full gpu-layer"
          />

          {/* Shimmering Prismatic Dispersion Rim */}
          <motion.div
            initial={{ scale: 0.02, opacity: 0.9 }}
            animate={{ scale: 3.1, opacity: 0 }}
            transition={{ duration: 0.86, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: wave.x,
              top: wave.y,
              width: '100vmax',
              height: '100vmax',
              marginLeft: '-50vmax',
              marginTop: '-50vmax',
              borderColor:
                wave.toTheme === 'dark'
                  ? 'rgba(255, 255, 255, 0.55)'
                  : 'rgba(56, 189, 248, 0.72)',
              boxShadow:
                wave.toTheme === 'dark'
                  ? '0 0 64px rgba(255, 255, 255, 0.32), inset 0 0 38px rgba(255, 255, 255, 0.18)'
                  : '0 0 64px rgba(251, 191, 36, 0.6), inset 0 0 38px rgba(91, 124, 250, 0.32)',
            }}
            className="absolute rounded-full border-2 gpu-layer"
          />

          {/* Secondary Outer Iris Aperture Ring */}
          <motion.div
            initial={{ scale: 0.01, opacity: 0.75 }}
            animate={{ scale: 2.35, opacity: 0 }}
            transition={{ delay: 0.06, duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: wave.x,
              top: wave.y,
              width: '85vmax',
              height: '85vmax',
              marginLeft: '-42.5vmax',
              marginTop: '-42.5vmax',
              borderColor:
                wave.toTheme === 'dark'
                  ? 'rgba(212, 212, 216, 0.38)'
                  : 'rgba(217, 119, 6, 0.5)',
            }}
            className="absolute rounded-full border gpu-layer"
          />

          {/* Shimmering Celestial / Golden Particles */}
          {sparks.map((s) => (
            <motion.span
              key={s.id}
              initial={{ x: wave.x, y: wave.y, scale: 0, opacity: 0.95 }}
              animate={{
                x: wave.x + s.dx,
                y: wave.y + s.dy,
                scale: [0.4, 1.35, 0],
                opacity: [0.95, 0.85, 0],
              }}
              transition={{
                duration: 0.72,
                delay: s.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                width: s.size,
                height: s.size,
                backgroundColor:
                  wave.toTheme === 'dark'
                    ? s.id % 2 === 0
                      ? '#F59E0B'
                      : '#FDE68A'
                    : s.id % 2 === 0
                      ? '#38BDF8'
                      : '#F59E0B',
                boxShadow:
                  wave.toTheme === 'dark'
                    ? '0 0 12px rgba(245, 158, 11, 0.8)'
                    : '0 0 12px rgba(56, 189, 248, 0.8)',
              }}
              className="absolute rounded-full gpu-layer"
            />
          ))}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

