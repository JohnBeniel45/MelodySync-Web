import type { Transition } from 'framer-motion'

export const STUDIO_PALETTE = {
  dark: {
    canvas: '#0E1015',
    surface: '#14171F',
    surfaceElevated: '#1E222C',
    surfacePressed: '#1D212B',
    textPrimary: '#F4F1EA',
    textSecondary: '#9BA3B4',
    textMuted: '#747D90',
    amber: '#E59A3C',
    amberSoft: '#281F12',
    liveGreen: '#34C78A',
    error: '#FB7185',
    ctaBg: '#F4F1EA',
    ctaText: '#0E1015',
  },
  light: {
    canvas: '#F9F7F2',
    surface: '#FFFFFF',
    surfaceElevated: '#F7F4ED',
    surfacePressed: '#EBE6DB',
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
    darkBg: ['#0E1015', '#14171F', '#101420'] as const,
    lightBg: ['#F9F7F2', '#F2EEE4', '#FAF8F4'] as const,
    cyanDark: '#5B7CFA',
    cyanLight: '#3B82F6',
    violetDark: '#E59A3C',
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

