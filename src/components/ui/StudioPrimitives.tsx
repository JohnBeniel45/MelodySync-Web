import { motion, type HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'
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
      whileHover={interactive ? { y: -1.5 } : undefined}
      whileTap={interactive ? { scale: 0.975 } : undefined}
      transition={MOTION_SPRINGS.studioCard}
      className={`${elevated ? 'studio-card-elevated' : 'studio-card'} rounded-[22px] gpu-layer ${className}`}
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
    primary: 'bg-cta-bg text-cta-text shadow-sm',
    secondary: 'studio-card-elevated text-text-primary hover:border-amber/40',
    amber: 'bg-amber text-[#1A1000] font-semibold shadow-sm',
    danger: 'bg-error/15 text-error border border-error/35 hover:bg-error/20',
    ghost: 'bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-elevated/60',
  }

  return (
    <motion.button
      type={type}
      whileHover={{ scale: 1.015 }}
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
    amber: 'bg-amber-soft border-amber/35 text-amber',
    live: 'bg-live/15 border-live/40 text-live',
    error: 'bg-error/15 border-error/40 text-error',
    neutral: 'bg-surface-elevated border-rim text-text-secondary',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${toneMap[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
