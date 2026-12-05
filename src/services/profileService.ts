import { doc, getDoc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore'
import type {
  CloudUserProfile,
  ConcertPitchHz,
  StreakStatusMode,
  ThemeMode,
} from '../types/melodysync'
import { getFirebaseDb } from './firebase'

const USER_PROFILES_COLLECTION = 'user_profiles'
const GUEST_PROFILE_KEY = 'melodysync_guest_profile'
const USER_PREFS_PREFIX = 'melodysync_user_prefs_'

export function buildDefaultMusicianName(email: string, isGuest: boolean): string {
  if (isGuest || !email.trim() || email.trim().toLowerCase() === 'guest musician') {
    return 'Guest Musician'
  }
  const localPart = email.split('@')[0]?.trim() ?? ''
  const cleaned = localPart
    .replace(/[._-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
  return cleaned || 'Musician'
}

export function docIdForEmail(email: string): string {
  return email.trim().toLowerCase().replace(/\//g, '_')
}

function getLocalTodayString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseYyyyMmDdLocal(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  return new Date(year, month, day, 0, 0, 0, 0)
}

function getLocalPrefs(accountKey: string): Partial<CloudUserProfile> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(
      accountKey === 'guest' ? GUEST_PROFILE_KEY : `${USER_PREFS_PREFIX}${accountKey}`,
    )
    if (!raw) return {}
    return JSON.parse(raw) as Partial<CloudUserProfile>
  } catch {
    return {}
  }
}

function saveLocalPrefs(accountKey: string, patch: Partial<CloudUserProfile>): void {
  if (typeof window === 'undefined') return
  const key = accountKey === 'guest' ? GUEST_PROFILE_KEY : `${USER_PREFS_PREFIX}${accountKey}`
  const existing = getLocalPrefs(accountKey)
  window.localStorage.setItem(key, JSON.stringify({ ...existing, ...patch }))
}

function normalizePitchHz(value: unknown): ConcertPitchHz {
  const num = typeof value === 'number' ? Math.round(value) : Number.NaN
  if (!Number.isFinite(num)) return 440
  return Math.max(432, Math.min(444, num))
}

function normalizeThemePref(value: unknown): ThemeMode | undefined {
  return value === 'light' || value === 'dark' ? value : undefined
}

export const profileService = {
  buildFallbackProfile(email: string, isGuest: boolean): CloudUserProfile {
    const normalizedEmail = isGuest ? 'guest' : email.trim().toLowerCase()
    const local = getLocalPrefs(normalizedEmail)
    return {
      email: isGuest ? 'Guest Musician' : normalizedEmail,
      display_name:
        local.display_name?.trim() || buildDefaultMusicianName(email, isGuest),
      streak_count: Math.max(1, local.streak_count ?? 1),
      last_streak_date: local.last_streak_date ?? null,
      reference_pitch_hz: normalizePitchHz(local.reference_pitch_hz),
      theme_preference: normalizeThemePref(local.theme_preference),
      precise_needle_mode: local.precise_needle_mode ?? false,
      haptic_feedback: local.haptic_feedback ?? true,
    }
  },

  async fetchProfile(email: string, isGuest: boolean): Promise<CloudUserProfile | null> {
    if (isGuest) {
      return this.buildFallbackProfile(email, true)
    }
    const db = getFirebaseDb()
    const normalizedEmail = email.trim().toLowerCase()
    if (!db || !normalizedEmail) return null

    const snap = await getDoc(doc(db, USER_PROFILES_COLLECTION, docIdForEmail(normalizedEmail)))
    if (!snap.exists()) return null

    const data = snap.data()
    const local = getLocalPrefs(normalizedEmail)
    const profile: CloudUserProfile = {
      email: (typeof data.email === 'string' && data.email.trim()) || normalizedEmail,
      display_name:
        (typeof data.display_name === 'string' && data.display_name) ||
        local.display_name ||
        buildDefaultMusicianName(normalizedEmail, false),
      streak_count: Math.max(1, Number(data.streak_count ?? 1) || 1),
      last_streak_date:
        typeof data.last_streak_date === 'string' ? data.last_streak_date : null,
      reference_pitch_hz: normalizePitchHz(data.reference_pitch_hz ?? local.reference_pitch_hz),
      theme_preference: normalizeThemePref(data.theme_preference ?? local.theme_preference),
      precise_needle_mode:
        typeof data.precise_needle_mode === 'boolean'
          ? data.precise_needle_mode
          : (local.precise_needle_mode ?? false),
      haptic_feedback:
        typeof data.haptic_feedback === 'boolean'
          ? data.haptic_feedback
          : (local.haptic_feedback ?? true),
    }
    saveLocalPrefs(normalizedEmail, profile)
    return profile
  },

  subscribeToProfile(
    email: string,
    isGuest: boolean,
    onUpdate: (profile: CloudUserProfile, existsInCloud: boolean) => void,
    onError?: (err: Error) => void,
  ): Unsubscribe {
    if (isGuest) {
      onUpdate(this.buildFallbackProfile(email, true), false)
      return () => {}
    }

    const db = getFirebaseDb()
    const normalizedEmail = email.trim().toLowerCase()
    if (!db || !normalizedEmail) {
      onUpdate(this.buildFallbackProfile(email, false), false)
      return () => {}
    }

    const ref = doc(db, USER_PROFILES_COLLECTION, docIdForEmail(normalizedEmail))
    return onSnapshot(
      ref,
      (snapshot) => {
        const local = getLocalPrefs(normalizedEmail)
        if (!snapshot.exists()) {
          onUpdate(this.buildFallbackProfile(normalizedEmail, false), false)
          return
        }

        const data = snapshot.data()
        const profile: CloudUserProfile = {
          email: (typeof data.email === 'string' && data.email.trim()) || normalizedEmail,
          display_name:
            (typeof data.display_name === 'string' && data.display_name.trim()) ||
            local.display_name ||
            buildDefaultMusicianName(normalizedEmail, false),
          streak_count: Math.max(1, Number(data.streak_count ?? 1) || 1),
          last_streak_date:
            typeof data.last_streak_date === 'string' ? data.last_streak_date : null,
          reference_pitch_hz: normalizePitchHz(
            data.reference_pitch_hz ?? local.reference_pitch_hz,
          ),
          theme_preference: normalizeThemePref(data.theme_preference ?? local.theme_preference),
          precise_needle_mode:
            typeof data.precise_needle_mode === 'boolean'
              ? data.precise_needle_mode
              : (local.precise_needle_mode ?? false),
          haptic_feedback:
            typeof data.haptic_feedback === 'boolean'
              ? data.haptic_feedback
              : (local.haptic_feedback ?? true),
        }
        saveLocalPrefs(normalizedEmail, profile)
        onUpdate(profile, true)
      },
      (err) => {
        onError?.(err)
      },
    )
  },

  async saveDisplayName(email: string, displayName: string, isGuest: boolean): Promise<boolean> {
    const trimmedName = displayName.trim()
    if (!trimmedName) return false

    const accountKey = isGuest ? 'guest' : email.trim().toLowerCase()
    saveLocalPrefs(accountKey, { display_name: trimmedName })
    if (isGuest) return true

    const db = getFirebaseDb()
    if (!db || !accountKey) return false

    await setDoc(
      doc(db, USER_PROFILES_COLLECTION, docIdForEmail(accountKey)),
      {
        email: accountKey,
        display_name: trimmedName,
      },
      { merge: true },
    )
    return true
  },

  async saveStreak(
    email: string,
    streakCount: number,
    lastStreakDate: string,
    fallbackDisplayName: string,
    isGuest: boolean,
  ): Promise<boolean> {
    const safeCount = Math.max(1, streakCount)
    const accountKey = isGuest ? 'guest' : email.trim().toLowerCase()
    saveLocalPrefs(accountKey, {
      streak_count: safeCount,
      last_streak_date: lastStreakDate,
      display_name: fallbackDisplayName,
    })

    if (isGuest) return true

    const db = getFirebaseDb()
    if (!db || !accountKey) return false

    await setDoc(
      doc(db, USER_PROFILES_COLLECTION, docIdForEmail(accountKey)),
      {
        email: accountKey,
        display_name: fallbackDisplayName.trim() || 'Musician',
        streak_count: safeCount,
        last_streak_date: lastStreakDate,
      },
      { merge: true },
    )
    return true
  },

  async savePreferences(
    email: string,
    patch: {
      reference_pitch_hz?: ConcertPitchHz
      theme_preference?: ThemeMode
      precise_needle_mode?: boolean
      haptic_feedback?: boolean
    },
    isGuest: boolean,
  ): Promise<void> {
    const cleanPatch = {
      ...patch,
      ...(patch.reference_pitch_hz !== undefined
        ? { reference_pitch_hz: normalizePitchHz(patch.reference_pitch_hz) }
        : {}),
    }
    const accountKey = isGuest ? 'guest' : email.trim().toLowerCase()
    saveLocalPrefs(accountKey, cleanPatch)
    if (isGuest) return

    const db = getFirebaseDb()
    if (!db || !accountKey) return

    await setDoc(
      doc(db, USER_PROFILES_COLLECTION, docIdForEmail(accountKey)),
      {
        email: accountKey,
        ...cleanPatch,
      },
      { merge: true },
    )
  },

  async evaluateDailyStreak(
    email: string,
    profile: CloudUserProfile,
    isGuest: boolean,
  ): Promise<{ streakCount: number; lastStreakDate: string; status: StreakStatusMode; changed: boolean }> {
    const todayStr = getLocalTodayString()
    const todayDate = parseYyyyMmDdLocal(todayStr)!
    const lastDateStr = profile.last_streak_date
    const baseStreak = Math.max(1, profile.streak_count || 1)

    if (!lastDateStr) {
      await this.saveStreak(email, 1, todayStr, profile.display_name, isGuest)
      return { streakCount: 1, lastStreakDate: todayStr, status: 'HAPPY', changed: true }
    }

    const lastDate = parseYyyyMmDdLocal(lastDateStr)
    if (!lastDate) {
      await this.saveStreak(email, baseStreak, todayStr, profile.display_name, isGuest)
      return { streakCount: baseStreak, lastStreakDate: todayStr, status: 'NORMAL', changed: true }
    }

    const diffMs = todayDate.getTime() - lastDate.getTime()
    const daysApart = Math.round(diffMs / (1000 * 60 * 60 * 24))

    if (daysApart <= 0) {
      return { streakCount: baseStreak, lastStreakDate: lastDateStr, status: 'NORMAL', changed: false }
    }

    if (daysApart === 1) {
      const nextStreak = baseStreak + 1
      await this.saveStreak(email, nextStreak, todayStr, profile.display_name, isGuest)
      return { streakCount: nextStreak, lastStreakDate: todayStr, status: 'HAPPY', changed: true }
    }

    await this.saveStreak(email, 1, todayStr, profile.display_name, isGuest)
    return { streakCount: 1, lastStreakDate: todayStr, status: 'ANGRY', changed: true }
  },
}
