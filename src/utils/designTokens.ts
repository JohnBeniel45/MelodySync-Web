import type { Transition } from 'framer-motion'

export const STUDIO_PALETTE = {
  dark: {
    canvas: '#09090B',
    surface: '#121215',
    surfaceElevated: '#1A1A1F',
    surfacePressed: '#23232A',
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    amber: '#F59E0B',
    amberSoft: '#291D0A',
    liveGreen: '#34D399',
    error: '#FB7185',
    ctaBg: '#F4F4F5',
    ctaText: '#09090B',
  },
  light: {
    canvas: '#F8F9FA',
    surface: '#FFFFFF',
    surfaceElevated: '#F1F3F5',
    surfacePressed: '#E4E4E7',
    textPrimary: '#111113',
    textSecondary: '#52525B',
    textMuted: '#71717A',
    amber: '#D97706',
    amberSoft: '#FFF3D6',
    liveGreen: '#16A34A',
    error: '#DC2626',
    ctaBg: '#111113',
    ctaText: '#FFFFFF',
  },
  cosmic: {
    darkBg: ['#02040B', '#080D1F', '#040612'] as const,
    lightBg: ['#F3F6FF', '#E7EEFF', '#F8FAFF'] as const,
    cyanDark: '#38BDF8',
    cyanLight: '#2563EB',
    violetDark: '#A855F7',
    violetLight: '#7C3AED',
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

