import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import type { AuthSession } from '../types/melodysync'
import { getFirebaseAuth } from './firebase'

const GUEST_SESSION_KEY = 'melodysync_guest_session'

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : ''

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Try again or switch to Sign Up.'
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.'
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.'
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.'
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection or use Guest Mode.'
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.'
  }
}

export const authService = {
  isGuestStored(): boolean {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(GUEST_SESSION_KEY) === 'true'
  },

  enterGuestMode(): AuthSession {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(GUEST_SESSION_KEY, 'true')
    }
    return {
      uid: null,
      email: 'Guest Musician',
      isGuest: true,
    }
  },

  clearGuestMode(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(GUEST_SESSION_KEY)
    }
  },

  async signIn(email: string, password: string): Promise<AuthSession> {
    const auth = getFirebaseAuth()
    if (!auth) {
      throw new Error('Firebase is not configured. Add your keys in .env.local.')
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
      this.clearGuestMode()
      return {
        uid: cred.user.uid,
        email: cred.user.email ?? email.trim().toLowerCase(),
        isGuest: false,
      }
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  },

  async signUp(email: string, password: string): Promise<AuthSession> {
    const auth = getFirebaseAuth()
    if (!auth) {
      throw new Error('Firebase is not configured. Add your keys in .env.local.')
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
      this.clearGuestMode()
      return {
        uid: cred.user.uid,
        email: cred.user.email ?? email.trim().toLowerCase(),
        isGuest: false,
      }
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  },

  async sendPasswordReset(email: string): Promise<void> {
    const auth = getFirebaseAuth()
    if (!auth) {
      throw new Error('Firebase is not configured. Add your keys in .env.local.')
    }
    try {
      await sendPasswordResetEmail(auth, email.trim())
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  },

  async signOut(): Promise<void> {
    this.clearGuestMode()
    const auth = getFirebaseAuth()
    if (auth?.currentUser) {
      await firebaseSignOut(auth)
    }
  },

  subscribeAuthState(onChange: (session: AuthSession | null) => void): () => void {
    const auth = getFirebaseAuth()
    if (!auth) {
      onChange(this.isGuestStored() ? { uid: null, email: 'Guest Musician', isGuest: true } : null)
      return () => {}
    }

    return onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        this.clearGuestMode()
        onChange({
          uid: user.uid,
          email: user.email ?? '',
          isGuest: false,
        })
      } else if (this.isGuestStored()) {
        onChange({
          uid: null,
          email: 'Guest Musician',
          isGuest: true,
        })
      } else {
        onChange(null)
      }
    })
  },
}
