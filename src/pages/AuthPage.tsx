import { AnimatePresence, motion } from 'framer-motion'
import {
  AudioWaveform,
  Eye,
  EyeOff,
  FolderKanban,
  Gauge,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
  User as UserIcon,
  Volume2,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { playGuitarStringTone, strumChord } from '../audio/chordSynth'
import { CosmicUniverseCanvas } from '../components/canvas/CosmicUniverseCanvas'
import { StudioButton } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { MOTION_SPRINGS } from '../utils/designTokens'

const PREVIEW_CHORDS = [
  { label: 'C Major', short: 'C', frets: [-1, 3, 2, 0, 1, 0] },
  { label: 'A Minor', short: 'Am', frets: [-1, 0, 2, 2, 1, 0] },
  { label: 'G Major', short: 'G', frets: [3, 2, 0, 0, 0, 3] },
] as const

export function AuthPage() {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const {
    isAuthenticated,
    isLoading: isAuthBooting,
    signIn,
    signUp,
    sendPasswordReset,
    continueAsGuest,
  } = useAuth()

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)
  const [activeAudioPreview, setActiveAudioPreview] = useState<string | null>(null)
  const cancelStrumRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      cancelStrumRef.current?.()
    }
  }, [])

  if (!isAuthBooting && isAuthenticated) {
    return <Navigate to="/tuner" replace />
  }

  const handlePreviewChord = async (chord: (typeof PREVIEW_CHORDS)[number]) => {
    cancelStrumRef.current?.()
    setActiveAudioPreview(chord.short)
    cancelStrumRef.current = await strumChord([...chord.frets], 1, {
      strumDelayMs: 42,
      onComplete: () => setActiveAudioPreview(null),
    })
  }

  const handlePreviewTunerTone = async () => {
    cancelStrumRef.current?.()
    setActiveAudioPreview('E2')
    await playGuitarStringTone(82.41, 1.35)
    window.setTimeout(() => {
      setActiveAudioPreview((cur) => (cur === 'E2' ? null : cur))
    }, 1100)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanEmail = email.trim()
    setErrorMessage(null)
    setResetSent(false)

    if (!cleanEmail) {
      setErrorMessage('Please enter your email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address.')
      return
    }

    if (mode === 'reset') {
      setIsSubmitting(true)
      try {
        await sendPasswordReset(cleanEmail)
        setResetSent(true)
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to send reset email.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (mode === 'signup' && displayName.trim().length > 0 && displayName.trim().length < 2) {
      setErrorMessage('Display name must be at least 2 characters.')
      return
    }

    if (!password) {
      setErrorMessage('Please enter your password.')
      return
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.')
      return
    }

    setIsSubmitting(true)
    try {
      if (mode === 'signup') {
        await signUp(cleanEmail, password, displayName.trim() || undefined)
      } else {
        await signIn(cleanEmail, password)
      }
      navigate('/tuner', { replace: true })
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGuestMode = () => {
    continueAsGuest()
    navigate('/tuner', { replace: true })
  }

  return (
    <div className="relative min-h-screen bg-canvas text-text-primary flex flex-col justify-between overflow-x-hidden">
      <CosmicUniverseCanvas />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-5 flex items-center justify-between">
        <div className="inline-flex items-center gap-2.5 rounded-full studio-card-elevated px-3.5 py-1.5 backdrop-blur-md">
          <img src="/tuna_bot.png" alt="MelodySync" className="h-5 w-5 object-contain" />
          <span className="text-xs font-bold tracking-tight text-text-primary">
            MelodySync Studio
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-live" />
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={MOTION_SPRINGS.bouncyTap}
          onClick={toggleTheme}
          aria-label="Toggle studio theme"
          className="inline-flex items-center gap-1.5 rounded-full studio-card-elevated px-3.5 py-1.5 text-xs font-semibold text-text-primary cursor-pointer"
        >
          {isDark ? <Moon className="h-3.5 w-3.5 text-amber" /> : <Sun className="h-3.5 w-3.5 text-amber" />}
          <span>{isDark ? 'Obsidian' : 'Alabaster'}</span>
        </motion.button>
      </header>

      {/* Main Responsive Showcase + Auth Grid */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 flex items-center px-5 py-8">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Desktop Studio Showcase (compact summary on mobile, rich column on lg+) */}
          <motion.section
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={MOTION_SPRINGS.studioCard}
            className="lg:col-span-6 space-y-6 text-center lg:text-left"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-soft border border-amber/35 px-3.5 py-1 text-[11px] font-bold tracking-wider uppercase text-amber">
              <Sparkles className="h-3.5 w-3.5" />
              Tune • Groove • Create
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-text-primary leading-[1.08]">
                Your Analog-Grade Guitar Studio,{' '}
                <span className="text-amber">Synced Everywhere.</span>
              </h1>
              <p className="text-sm sm:text-base text-text-secondary max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Zero-lag Web Audio YIN tuner, interactive chord voicings, drift-free
                metronome, cloud riff vault, and Tuna AI—synced live with MelodySync Android.
              </p>
            </div>

            {/* Interactive Audio Preview Badges (Desktop + Tablet) */}
            <div className="hidden sm:block space-y-3">
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={MOTION_SPRINGS.bouncyTap}
                  onClick={() => void handlePreviewTunerTone()}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold border cursor-pointer transition-colors ${
                    activeAudioPreview === 'E2'
                      ? 'bg-live/15 border-live text-live'
                      : 'studio-card-elevated text-text-primary hover:border-amber/50'
                  }`}
                >
                  <AudioWaveform className="h-3.5 w-3.5 text-live" />
                  <span>E2 • 82.4 Hz</span>
                  <span className="font-mono text-[10px] opacity-80">±0.0c</span>
                </motion.button>

                {PREVIEW_CHORDS.map((chord) => {
                  const playing = activeAudioPreview === chord.short
                  return (
                    <motion.button
                      key={chord.short}
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.94 }}
                      transition={MOTION_SPRINGS.bouncyTap}
                      onClick={() => void handlePreviewChord(chord)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border cursor-pointer transition-colors ${
                        playing
                          ? 'bg-amber text-[#1A1000] border-amber'
                          : 'studio-card-elevated text-text-primary hover:border-amber/50'
                      }`}
                    >
                      <Volume2 className={`h-3.5 w-3.5 ${playing ? 'text-[#1A1000]' : 'text-amber'}`} />
                      <span>Strum {chord.short}</span>
                    </motion.button>
                  )
                })}
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto lg:mx-0 pt-2">
                <div className="rounded-2xl studio-card p-3 flex items-center gap-2.5">
                  <Gauge className="h-4 w-4 text-amber shrink-0" />
                  <div className="text-left">
                    <p className="text-xs font-bold text-text-primary">40–240 BPM</p>
                    <p className="text-[10px] text-text-muted">Lookahead Clock</p>
                  </div>
                </div>
                <div className="rounded-2xl studio-card p-3 flex items-center gap-2.5">
                  <FolderKanban className="h-4 w-4 text-live shrink-0" />
                  <div className="text-left">
                    <p className="text-xs font-bold text-text-primary">Riff Vault</p>
                    <p className="text-[10px] text-text-muted">Live Firestore</p>
                  </div>
                </div>
                <div className="rounded-2xl studio-card p-3 flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-amber shrink-0" />
                  <div className="text-left">
                    <p className="text-xs font-bold text-text-primary">Tuna AI</p>
                    <p className="text-[10px] text-text-muted">Coach &amp; Chords</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Auth Card Column */}
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={MOTION_SPRINGS.studioCard}
            className="lg:col-span-6 flex flex-col items-center"
          >
            <div className="w-full max-w-[440px] rounded-[28px] studio-card backdrop-blur-2xl p-6 sm:p-7 shadow-2xl gpu-layer">
              {/* Floating Tuna Bot Header */}
              <div className="flex flex-col items-center text-center">
                <motion.div
                  animate={{ y: [-4, 4, -4], rotate: [-2, 2, -2] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-[72px] w-[72px] rounded-full studio-card-elevated border border-amber/40 p-2.5 flex items-center justify-center shadow-lg gpu-layer"
                >
                  <img
                    src="/tuna_bot.png"
                    alt="Tuna Bot"
                    className="h-full w-full object-contain"
                  />
                </motion.div>

                <h2 className="mt-3.5 text-[22px] font-bold tracking-tight text-text-primary">
                  {mode === 'signup'
                    ? 'Create Your Studio Account'
                    : mode === 'reset'
                      ? 'Reset Password'
                      : 'Welcome Back'}
                </h2>
                <p className="mt-1 text-xs text-text-secondary">
                  {mode === 'signup'
                    ? 'Sync your riffs, practice streaks & pitch calibration'
                    : mode === 'reset'
                      ? 'Enter your email to receive a Firebase reset link'
                      : 'Sign in to access your tuner, chords & cloud riff vault'}
                </p>
              </div>

              {/* Framer Motion layoutId Sliding Tabs */}
              {mode !== 'reset' && (
                <div className="mt-5 grid grid-cols-2 rounded-2xl bg-surface-elevated p-1 border border-rim">
                  {(
                    [
                      ['signin', 'Sign In'],
                      ['signup', 'Create Account'],
                    ] as const
                  ).map(([tabKey, label]) => {
                    const selected = mode === tabKey
                    return (
                      <button
                        key={tabKey}
                        type="button"
                        onClick={() => {
                          setMode(tabKey)
                          setErrorMessage(null)
                          setResetSent(false)
                        }}
                        className={`relative rounded-xl py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          selected ? 'text-cta-text' : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="authTabIndicator"
                            transition={MOTION_SPRINGS.liquidDock}
                            className="absolute inset-0 rounded-xl bg-cta-bg shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{label}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
                <AnimatePresence initial={false}>
                  {mode === 'signup' && (
                    <motion.div
                      key="display-name-field"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <label
                        className="block text-xs font-medium text-text-secondary mb-1.5"
                        htmlFor="auth-display-name"
                      >
                        Display Name
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                        <input
                          id="auth-display-name"
                          type="text"
                          autoComplete="name"
                          value={displayName}
                          onChange={(e) => {
                            setDisplayName(e.target.value)
                            setErrorMessage(null)
                          }}
                          placeholder="e.g. Alex Rivera"
                          className="w-full rounded-[14px] border border-rim bg-surface-elevated pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-amber transition-colors"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label
                    className="block text-xs font-medium text-text-secondary mb-1.5"
                    htmlFor="auth-email"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setErrorMessage(null)
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-[14px] border border-rim bg-surface-elevated pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-amber transition-colors"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        className="block text-xs font-medium text-text-secondary"
                        htmlFor="auth-password"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset')
                            setErrorMessage(null)
                            setResetSent(false)
                          }}
                          className="text-xs font-medium text-amber hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          setErrorMessage(null)
                        }}
                        placeholder="At least 6 characters"
                        className="w-full rounded-[14px] border border-rim bg-surface-elevated pl-10 pr-10 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-amber transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {errorMessage && (
                    <motion.p
                      key="auth-error"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="rounded-xl bg-error/10 border border-error/25 px-3 py-2 text-xs font-medium text-center text-error"
                    >
                      {errorMessage}
                    </motion.p>
                  )}
                  {resetSent && (
                    <motion.p
                      key="reset-sent"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="rounded-xl bg-live/10 border border-live/25 px-3 py-2 text-xs font-medium text-center text-live"
                    >
                      Reset email dispatched! Check your inbox and spam folder.
                    </motion.p>
                  )}
                </AnimatePresence>

                <StudioButton
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full !rounded-[14px] !py-3 mt-1"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : mode === 'signup' ? (
                    'Create Account & Sync'
                  ) : mode === 'reset' ? (
                    <>
                      <KeyRound className="h-4 w-4" />
                      Send Password Reset Link
                    </>
                  ) : (
                    'Sign In to Studio'
                  )}
                </StudioButton>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin')
                      setErrorMessage(null)
                    }}
                    className="w-full text-center text-xs font-semibold text-text-secondary hover:text-text-primary py-1 cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>
                )}
              </form>
            </div>

            {/* Prominent Offline Guest Studio CTA */}
            <StudioButton
              variant="secondary"
              disabled={isSubmitting}
              onClick={handleGuestMode}
              className="mt-4 w-full max-w-[440px] !rounded-2xl !py-3"
            >
              Continue as Guest (Offline Studio)
            </StudioButton>
          </motion.section>
        </div>
      </main>

      <footer className="relative z-10 pb-4 text-center text-[11px] text-text-muted">
        MelodySync Studio Web • Shared Firebase Backend (melodysync-d20aa)
      </footer>
    </div>
  )
}
