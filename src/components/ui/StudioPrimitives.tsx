import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { MOTION_SPRINGS } from '../../utils/designTokens'

interface StudioCardProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  elevated?: boolean
  interactive?: boolean
  className?: string
}

export function StudioCard({
  children,
  elevated = false,
  interactive = false,
  className = '',
  ...rest
}: StudioCardProps) {
  return (
    <motion.div
      whileHover={interactive ? { y: -1.5, scale: 1.008 } : undefined}
      whileTap={interactive ? { scale: 0.98 } : undefined}
      transition={MOTION_SPRINGS.studioCard}
      className={`${elevated ? 'studio-card-elevated' : 'studio-card'} rounded-[24px] gpu-layer ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

interface StudioButtonProps extends HTMLMotionProps<'button'> {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'amber' | 'danger' | 'ghost'
  className?: string
}

export function StudioButton({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: StudioButtonProps) {
  const variantClasses: Record<NonNullable<StudioButtonProps['variant']>, string> = {
    primary: 'bg-cta-bg text-cta-text shadow-md',
    secondary: 'studio-card-elevated text-text-primary hover:border-amber/45',
    amber: 'bg-amber text-[#1A1000] font-semibold shadow-md',
    danger: 'bg-error/15 text-error border border-error/35 hover:bg-error/25 backdrop-blur-xl',
    ghost: 'bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-elevated/60',
  }

  return (
    <motion.button
      type={type}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.94 }}
      transition={MOTION_SPRINGS.bouncyTap}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold cursor-pointer select-none gpu-layer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  )
}

interface StudioPillProps {
  children: ReactNode
  tone?: 'amber' | 'live' | 'error' | 'neutral'
  className?: string
}

export function StudioPill({
  children,
  tone = 'neutral',
  className = '',
}: StudioPillProps) {
  const toneMap: Record<NonNullable<StudioPillProps['tone']>, string> = {
    amber: 'bg-amber-soft/80 border-amber/40 text-amber',
    live: 'bg-live/15 border-live/45 text-live',
    error: 'bg-error/15 border-error/45 text-error',
    neutral: 'bg-surface-elevated border-rim text-text-secondary',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3 py-1 text-xs font-semibold ${toneMap[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

interface StudioModalProps {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
  maxWidthClass?: string
}

/**
 * Viewport-safe portal modal that never gets trapped by transformed ancestors
 * (such as Framer Motion `.gpu-layer` wrappers) and stays strictly centered in `100dvh`.
 */
export function StudioModal({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
}: StudioModalProps) {
  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 8 }}
            transition={MOTION_SPRINGS.studioCard}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidthClass} max-h-[85dvh] overflow-y-auto rounded-[28px] studio-card p-6 shadow-2xl gpu-layer`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
