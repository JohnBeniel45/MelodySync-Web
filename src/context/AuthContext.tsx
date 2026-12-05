import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTheme } from '../hooks/useTheme'
import { useToast } from '../hooks/useToast'
import { authService } from '../services/authService'
import { profileService } from '../services/profileService'
import type {
  AuthSession,
  CloudUserProfile,
  ConcertPitchHz,
  StreakStatusMode,
  ThemeMode,
} from '../types/melodysync'
import { AuthContext } from './authContextDef'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme()
  const { showToast } = useToast()

  const [session, setSession] = useState<AuthSession | null>(null)
  const [profile, setProfile] = useState<CloudUserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [syncedProfileKey, setSyncedProfileKey] = useState<string | null>(null)
  const [streakModalStatus, setStreakModalStatus] = useState<StreakStatusMode | null>(null)

  const currentAccountId = session
    ? session.isGuest
      ? 'guest'
      : session.email.trim().toLowerCase()
    : null
  const isProfileSyncing = Boolean(currentAccountId && syncedProfileKey !== currentAccountId)

  const streakEvaluatedForAccountRef = useRef<string | null>(null)
  const themeSyncedForAccountRef = useRef<string | null>(null)

  useEffect(() => {
    const unsubscribe = authService.subscribeAuthState((nextSession) => {
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setSyncedProfileKey(null)
        streakEvaluatedForAccountRef.current = null
        themeSyncedForAccountRef.current = null
      }
      setIsLoading(false)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!session || !currentAccountId) return

    const accountId = currentAccountId
    const unsubscribe = profileService.subscribeToProfile(
      session.email,
      session.isGuest,
      (nextProfile, existsInCloud) => {
        setProfile(nextProfile)
        setSyncedProfileKey(accountId)

        if (
          nextProfile.theme_preference &&
          themeSyncedForAccountRef.current !== accountId
        ) {
          themeSyncedForAccountRef.current = accountId
          setTheme(nextProfile.theme_preference)
        }

        if (
          !session.isGuest &&
          !existsInCloud &&
          nextProfile.display_name
        ) {
          void profileService.saveDisplayName(session.email, nextProfile.display_name, false)
        }

        if (streakEvaluatedForAccountRef.current !== accountId) {
          streakEvaluatedForAccountRef.current = accountId
          void profileService
            .evaluateDailyStreak(session.email, nextProfile, session.isGuest)
            .then((result) => {
              if (result.changed) {
                setStreakModalStatus(result.status)
              }
            })
            .catch(() => {
              // Ignore transient offline streak sync error; local prefs preserve state
            })
        }
      },
      (err) => {
        setSyncedProfileKey(accountId)
        showToast(`Profile sync warning: ${err.message}`, 'error')
      },
    )

    return unsubscribe
  }, [session, currentAccountId, setTheme, showToast])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const nextSession = await authService.signIn(email, password)
      setSession(nextSession)
      showToast('Welcome back to MelodySync Studio!', 'success')
    },
    [showToast],
  )

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string) => {
      const nextSession = await authService.signUp(email, password)
      setSession(nextSession)
      const defaultProfile = profileService.buildFallbackProfile(nextSession.email, false)
      const chosenName = displayName?.trim() || defaultProfile.display_name
      await profileService.saveDisplayName(nextSession.email, chosenName, false)
      showToast('Account created & synced to cloud!', 'success')
    },
    [showToast],
  )

  const sendPasswordReset = useCallback(
    async (email: string) => {
      await authService.sendPasswordReset(email)
      showToast(`Password reset email sent to ${email.trim()}`, 'success')
    },
    [showToast],
  )

  const continueAsGuest = useCallback(() => {
    const guestSession = authService.enterGuestMode()
    setSession(guestSession)
    showToast('Entered Offline Guest Mode (saved locally on this device)', 'info')
  }, [showToast])

  const signOut = useCallback(async () => {
    await authService.signOut()
    setSession(null)
    setProfile(null)
    showToast('Signed out of MelodySync Studio', 'info')
  }, [showToast])

  const updateDisplayName = useCallback(
    async (name: string): Promise<boolean> => {
      if (!session) return false
      try {
        const ok = await profileService.saveDisplayName(session.email, name, session.isGuest)
        if (ok) {
          setProfile((prev) =>
            prev
              ? { ...prev, display_name: name.trim() }
              : { ...profileService.buildFallbackProfile(session.email, session.isGuest), display_name: name.trim() },
          )
          showToast(
            session.isGuest ? 'Display name updated locally' : 'Display name synced to cloud!',
            'success',
          )
        }
        return ok
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update display name', 'error')
        return false
      }
    },
    [session, showToast],
  )

  const updatePreferences = useCallback(
    async (patch: {
      reference_pitch_hz?: ConcertPitchHz
      theme_preference?: ThemeMode
      precise_needle_mode?: boolean
      haptic_feedback?: boolean
    }) => {
      if (!session) return
      setProfile((prev) =>
        prev
          ? { ...prev, ...patch }
          : { ...profileService.buildFallbackProfile(session.email, session.isGuest), ...patch },
      )
      try {
        await profileService.savePreferences(session.email, patch, session.isGuest)
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save preferences', 'error')
      }
    },
    [session, showToast],
  )

  const dismissStreakModal = useCallback(() => setStreakModalStatus(null), [])
  const openStreakModal = useCallback(() => setStreakModalStatus('NORMAL'), [])

  const logPracticeCheckIn = useCallback(async () => {
    if (!session) return
    const current = profile ?? profileService.buildFallbackProfile(session.email, session.isGuest)
    const result = await profileService.evaluateDailyStreak(
      session.email,
      current,
      session.isGuest,
    )
    setProfile((prev) =>
      prev
        ? { ...prev, streak_count: result.streakCount, last_streak_date: result.lastStreakDate }
        : { ...current, streak_count: result.streakCount, last_streak_date: result.lastStreakDate },
    )
    if (result.changed) {
      setStreakModalStatus(result.status)
      showToast(`Practice logged! ${result.streakCount}-day streak synced.`, 'success')
    } else {
      setStreakModalStatus('HAPPY')
      showToast(`Today's practice is already logged (${result.streakCount}-day streak)!`, 'info')
    }
  }, [profile, session, showToast])

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        isLoading,
        isProfileSyncing,
        isAuthenticated: Boolean(session),
        isGuest: Boolean(session?.isGuest),
        streakModalStatus,
        dismissStreakModal,
        openStreakModal,
        logPracticeCheckIn,
        signIn,
        signUp,
        sendPasswordReset,
        continueAsGuest,
        signOut,
        updateDisplayName,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
