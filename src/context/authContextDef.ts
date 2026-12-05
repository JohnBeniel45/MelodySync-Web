import { createContext } from 'react'
import type {
  AuthSession,
  CloudUserProfile,
  ConcertPitchHz,
  StreakStatusMode,
  ThemeMode,
} from '../types/melodysync'

export interface AuthContextValue {
  session: AuthSession | null
  profile: CloudUserProfile | null
  isLoading: boolean
  isProfileSyncing: boolean
  isAuthenticated: boolean
  isGuest: boolean
  streakModalStatus: StreakStatusMode | null
  dismissStreakModal: () => void
  openStreakModal: () => void
  logPracticeCheckIn: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, displayName?: string) => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  continueAsGuest: () => void
  signOut: () => Promise<void>
  updateDisplayName: (name: string) => Promise<boolean>
  updatePreferences: (patch: {
    reference_pitch_hz?: ConcertPitchHz
    theme_preference?: ThemeMode
    precise_needle_mode?: boolean
    haptic_feedback?: boolean
  }) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

