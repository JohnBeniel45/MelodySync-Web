import { motion } from 'framer-motion'
import { useState } from 'react'
import { useTheme } from '../../hooks/useTheme'
import { MOTION_SPRINGS } from '../../utils/designTokens'

interface ScenicThemeToggleProps {
  onAfterToggle?: (nextTheme: 'light' | 'dark') => void
  compact?: boolean
  className?: string
}

/**
 * Scenic "Light" & "Dark" Liquid Glass Toggle Switch.
 * Features a daytime sky + drifting clouds + sun in Light mode,
 * morphing into a starry Obsidian night sky + crescent moon in Dark mode,
 * with a magnifying Liquid Glass lens thumb that zooms while sliding.
 */
export function ScenicThemeToggle({
  onAfterToggle,
  compact = false,
  className = '',
}: ScenicThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme()
  const [isPressed, setIsPressed] = useState(false)

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const origin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    }
    const nextTheme = isDark ? 'light' : 'dark'
    toggleTheme(origin)
    onAfterToggle?.(nextTheme)
  }

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {!compact && (
        <span
          className={`text-xs font-bold tracking-tight transition-colors ${
            !isDark ? 'text-text-primary' : 'text-text-muted'
          }`}
        >
          Light
        </span>
      )}

      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label="Toggle Light and Dark Theme"
        onClick={handleToggle}
        onPointerDown={() => setIsPressed(true)}
        onPointerUp={() => setIsPressed(false)}
        onPointerCancel={() => setIsPressed(false)}
        onPointerLeave={() => setIsPressed(false)}
        className={`relative ${
          compact ? 'w-[66px] h-[30px]' : 'w-[80px] h-[34px]'
        } rounded-full p-[3px] overflow-hidden cursor-pointer border transition-all duration-500 ${
          isDark
            ? 'border-white/20 shadow-[inset_0_2px_8px_rgba(0,0,0,0.85),0_8px_22px_-6px_rgba(0,0,0,0.65)]'
            : 'border-sky-300/80 shadow-[inset_0_2px_8px_rgba(14,116,144,0.22),0_8px_22px_-6px_rgba(56,189,248,0.4)]'
        }`}
        style={{
          background: isDark
            ? 'linear-gradient(135deg, #09090B 0%, #141418 55%, #1E1E24 100%)'
            : 'linear-gradient(135deg, #38BDF8 0%, #7DD3FC 55%, #BAE6FD 100%)',
        }}
      >
        {/* Daytime Sky Scenery (Clouds + Warm Sun) */}
        <motion.div
          animate={{ opacity: isDark ? 0 : 1, y: isDark ? 8 : 0 }}
          transition={{ duration: 0.35 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {/* Warm Sun on right side of track */}
          <span className="absolute right-2.5 top-1.5 h-3.5 w-3.5 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(253,224,71,0.95)]" />
          {/* Drifting Soft Clouds */}
          <motion.svg
            viewBox="0 0 80 34"
            animate={{ x: [-2, 3, -2] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M28 34c0-4 3.5-7 7.5-7 1.2-3 4.2-5 7.7-5 4.3 0 7.8 3.2 8.2 7.2 2.4.5 4.6 2.3 4.6 4.8H28z"
              fill="rgba(255,255,255,0.92)"
            />
            <path
              d="M48 34c0-3 2.8-5.5 6.2-5.5 1-2.2 3.3-3.5 5.9-3.5 3.4 0 6.2 2.4 6.5 5.4 1.8.4 3.4 1.6 3.4 3.6H48z"
              fill="rgba(255,255,255,0.75)"
            />
          </motion.svg>
        </motion.div>

        {/* Nighttime Obsidian Starry Sky + Crescent Moon */}
        <motion.div
          animate={{ opacity: isDark ? 1 : 0, y: isDark ? 0 : -8 }}
          transition={{ duration: 0.35 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {/* Twinkling Stars */}
          <span className="absolute left-2.5 top-2 h-1 w-1 rounded-full bg-white/90 animate-pulse" />
          <span className="absolute left-5 bottom-2 h-1.5 w-1.5 rounded-full bg-amber-300/90" />
          <span className="absolute left-8 top-2.5 h-1 w-1 rounded-full bg-sky-200/80" />
          <span className="absolute left-11 bottom-2.5 h-1 w-1 rounded-full bg-white/70 animate-pulse" />
          {/* Subtle Crescent Moon Glow on left side */}
          <svg
            viewBox="0 0 24 24"
            className="absolute left-2 top-1.5 h-3.5 w-3.5 text-amber-200 drop-shadow-[0_0_6px_rgba(253,230,138,0.75)]"
            fill="currentColor"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
          </svg>
        </motion.div>

        {/* Magnifying Liquid Glass Lens Thumb */}
        <div
          className={`relative z-10 flex h-full w-full items-center ${
            isDark ? 'justify-end' : 'justify-start'
          }`}
        >
          <motion.span
            layout
            animate={{
              scale: isPressed ? 1.24 : 1,
            }}
            transition={MOTION_SPRINGS.bouncyTap}
            className={`block ${
              compact ? 'h-6 w-6' : 'h-7 w-7'
            } rounded-full liquid-lens gpu-layer`}
          />
        </div>
      </button>

      {!compact && (
        <span
          className={`text-xs font-bold tracking-tight transition-colors ${
            isDark ? 'text-text-primary' : 'text-text-muted'
          }`}
        >
          Dark
        </span>
      )}
    </div>
  )
}

