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

const SPARK_COUNT = 16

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
          {/* Primary Celestial Radial Shockwave */}
          <motion.div
            initial={{ scale: 0.04, opacity: 0.92 }}
            animate={{ scale: 3.4, opacity: 0 }}
            transition={{ duration: 0.88, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: wave.x,
              top: wave.y,
              width: '120vmax',
              height: '120vmax',
              marginLeft: '-60vmax',
              marginTop: '-60vmax',
              background:
                wave.toTheme === 'dark'
                  ? 'radial-gradient(circle, rgba(245,158,11,0.34) 0%, rgba(18,18,24,0.42) 34%, rgba(9,9,11,0.0) 68%)'
                  : 'radial-gradient(circle, rgba(255,237,179,0.58) 0%, rgba(125,211,252,0.34) 36%, rgba(248,249,250,0.0) 68%)',
            }}
            className="absolute rounded-full gpu-layer"
          />

          {/* Liquid Glass Prism Shockwave Ring */}
          <motion.div
            initial={{ scale: 0.02, opacity: 0.85 }}
            animate={{ scale: 2.9, opacity: 0 }}
            transition={{ duration: 0.82, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: wave.x,
              top: wave.y,
              width: '100vmax',
              height: '100vmax',
              marginLeft: '-50vmax',
              marginTop: '-50vmax',
              borderColor:
                wave.toTheme === 'dark'
                  ? 'rgba(245, 158, 11, 0.55)'
                  : 'rgba(56, 189, 248, 0.65)',
              boxShadow:
                wave.toTheme === 'dark'
                  ? '0 0 48px rgba(245, 158, 11, 0.45)'
                  : '0 0 48px rgba(251, 191, 36, 0.55)',
            }}
            className="absolute rounded-full border-2 gpu-layer"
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

