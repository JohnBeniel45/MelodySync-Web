import type { Transition } from 'framer-motion'

export const STUDIO_PALETTE = {
  dark: {
    canvas: '#09090B',
    surface: 'rgba(24, 24, 28, 0.42)',
    surfaceElevated: 'rgba(24, 24, 28, 0.48)',
    surfacePressed: 'rgba(255, 255, 255, 0.12)',
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    amber: '#F59E0B',
    amberSoft: 'rgba(245, 158, 11, 0.14)',
    liveGreen: '#10B981',
    error: '#F43F5E',
    ctaBg: '#FFFFFF',
    ctaText: '#09090B',
  },
  light: {
    canvas: '#F9F7F2',
    surface: 'rgba(255, 255, 255, 0.62)',
    surfaceElevated: 'rgba(255, 255, 255, 0.66)',
    surfacePressed: 'rgba(255, 255, 255, 0.88)',
    textPrimary: '#16181D',
    textSecondary: '#525866',
    textMuted: '#767D8C',
    amber: '#D97706',
    amberSoft: '#FFF3D6',
    liveGreen: '#16A34A',
    error: '#DC2626',
    ctaBg: '#16181D',
    ctaText: '#FFFFFF',
  },
  cosmic: {
    darkBg: ['#09090B', '#111114', '#18181C'] as const,
    lightBg: ['#F9F7F2', '#F2EEE4', '#FAF8F4'] as const,
    cyanDark: '#FAFAFA',
    cyanLight: '#3B82F6',
    violetDark: '#A1A1AA',
    violetLight: '#D97706',
  },
} as const

export const MOTION_SPRINGS: Record<string, Transition> = {
  bouncyTap: {
    type: 'spring',
    stiffness: 420,
    damping: 26,
    mass: 0.85,
  },
  liquidDock: {
    type: 'spring',
    stiffness: 340,
    damping: 30,
    mass: 0.9,
  },
  studioCard: {
    type: 'spring',
    stiffness: 280,
    damping: 24,
  },
  tunerNeedle: {
    type: 'spring',
    stiffness: 240,
    damping: 22,
  },
  beatPulse: {
    type: 'spring',
    stiffness: 360,
    damping: 20,
  },
}

