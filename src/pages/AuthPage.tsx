import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CosmicUniverseCanvas } from '../components/canvas/CosmicUniverseCanvas'
import { ScenicThemeToggle } from '../components/ui/ScenicThemeToggle'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { MOTION_SPRINGS } from '../utils/designTokens'

export function AuthPage() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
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

  const cardRef = useRef<HTMLDivElement | null>(null)
  const [sheen, setSheen] = useState({ x: 50, y: 20, active: false })

  if (!isAuthBooting && isAuthenticated) {
    return <Navigate to="/tuner" replace />
  }

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0 || rect.height <= 0) return
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100)
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100)
    setSheen({ x: xPct, y: yPct, active: true })
  }

  const handleCardPointerLeave = () => {
    setSheen((prev) => ({ ...prev, active: false }))
  }

  const handleSwitchMode = (nextMode: 'signin' | 'signup' | 'reset') => {
    setMode(nextMode)
    setErrorMessage(null)
    setResetSent(false)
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
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to send reset email.',
        )
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (
      mode === 'signup' &&
      displayName.trim().length > 0 &&
      displayName.trim().length < 2
    ) {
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
      setErrorMessage(
        err instanceof Error ? err.message : 'Authentication failed.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGuestMode = () => {
    continueAsGuest()
    navigate('/tuner', { replace: true })
  }

  const headingText =
    mode === 'signup'
      ? 'Create Account'
      : mode === 'reset'
        ? 'Reset Password'
        : 'Welcome Back'

  return (
    <div
      className={`relative min-h-[100dvh] flex flex-col justify-between overflow-x-hidden transition-colors duration-500 ${
        isDark ? 'bg-[#09090B] text-[#FAFAFA]' : 'bg-[#F8F6F1] text-[#14171F]'
      }`}
    >
      {/* 70%-Transparent Interactive Guitar & Music Canvas */}
      <CosmicUniverseCanvas interactive />

      {/* Minimal Top Bar: Brand Mark + Scenic Light/Dark Toggle */}
      <header className="relative z-10 mx-auto w-full max-w-5xl px-5 pt-4 sm:pt-5 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full liquid-glass-pill px-3.5 py-1.5">
          <img
            src="/tuna_bot.png"
            alt="MelodySync"
            className="h-5 w-5 object-contain"
          />
          <span className="font-display text-xs font-bold tracking-tight">
            MelodySync
          </span>
        </div>

        <ScenicThemeToggle compact />
      </header>

      {/* Centered Single Liquid Glass Auth Card (Zero-Scroll) */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-4">
        <div className="relative w-full max-w-[420px]">
          {/* Soft Ambient Rim Aurora Behind Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[40px] blur-2xl opacity-75"
            style={{
              background: isDark
                ? 'radial-gradient(circle at 25% 20%, rgba(255, 255, 255, 0.08), transparent 55%), radial-gradient(circle at 80% 85%, rgba(255, 255, 255, 0.05), transparent 55%)'
                : 'radial-gradient(circle at 25% 20%, rgba(217, 119, 6, 0.15), transparent 55%), radial-gradient(circle at 80% 85%, rgba(56, 189, 248, 0.18), transparent 55%)',
            }}
          />

          <motion.div
            ref={cardRef}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 140, damping: 20 }}
            className="auth-liquid-glass rounded-[30px] p-6 sm:p-7 overflow-hidden"
          >
            {/* Cursor-Reactive Specular Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: sheen.active ? 1 : 0,
                background: isDark
                  ? `radial-gradient(280px circle at ${sheen.x}% ${sheen.y}%, rgba(255, 255, 255, 0.09), transparent 70%)`
                  : `radial-gradient(280px circle at ${sheen.x}% ${sheen.y}%, rgba(255, 255, 255, 0.55), transparent 70%)`,
              }}
            />

            <div className="relative z-10 space-y-5">
              {/* Borderless 68px Floating/Waving Tuna Bot + Clean Headline */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06, duration: 0.35 }}
                className="flex flex-col items-center text-center"
              >
                <motion.img
                  src="/tuna_bot.png"
                  alt="Tuna Bot"
                  animate={{
                    y: [0, -5, 0],
                    rotate: [-3, 4, -3],
                  }}
                  transition={{
                    y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
                    rotate: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  className="h-[68px] w-[68px] object-contain select-none drop-shadow-[0_12px_24px_rgba(255,255,255,0.16)]"
                />

                <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
                  {headingText}
                </h1>
              </motion.div>

              {/* Spring-Animated Sign In / Create Account Switcher */}
              {mode !== 'reset' ? (
                <div className="relative grid grid-cols-2 rounded-2xl liquid-glass-pill p-1">
                  {(['signin', 'signup'] as const).map((tab) => {
                    const active = mode === tab
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => handleSwitchMode(tab)}
                        className={`relative rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? isDark
                              ? 'text-[#09090B]'
                              : 'text-white'
                            : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-mode-capsule"
                            transition={MOTION_SPRINGS.liquidDock}
                            className={`absolute inset-0 rounded-xl shadow-sm ${
                              isDark ? 'bg-[#F59E0B]' : 'bg-[#14171F]'
                            }`}
                          />
                        )}
                        <span className="relative z-10">
                          {tab === 'signin' ? 'Sign In' : 'Create Account'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSwitchMode('signin')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign In
                </button>
              )}

              {/* Form Fields */}
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <AnimatePresence initial={false}>
                  {mode === 'signup' && (
                    <motion.div
                      key="display-name-field"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                        Display Name
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Your musician name"
                          autoComplete="name"
                          className="w-full rounded-2xl border border-rim bg-surface/55 pl-10 pr-4 py-2.5 text-base sm:text-sm text-text-primary placeholder:text-text-muted outline-none transition focus:border-amber focus:ring-2 focus:ring-amber/25"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full rounded-2xl border border-rim bg-surface/55 pl-10 pr-4 py-2.5 text-base sm:text-sm text-text-primary placeholder:text-text-muted outline-none transition focus:border-amber focus:ring-2 focus:ring-amber/25"
                    />
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {mode !== 'reset' && (
                    <motion.div
                      key="password-field"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-text-secondary">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSwitchMode('reset')}
                          className="text-[11px] font-semibold text-amber hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          autoComplete={
                            mode === 'signup' ? 'new-password' : 'current-password'
                          }
                          className="w-full rounded-2xl border border-rim bg-surface/55 pl-10 pr-10 py-2.5 text-base sm:text-sm text-text-primary placeholder:text-text-muted outline-none transition focus:border-amber focus:ring-2 focus:ring-amber/25"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {errorMessage && (
                  <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500">
                    {errorMessage}
                  </p>
                )}

                {resetSent && (
                  <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-500">
                    Password reset link sent to {email.trim()}.
                  </p>
                )}

                <motion.button
                  type="submit"
                  disabled={isSubmitting}
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.975 }}
                  transition={MOTION_SPRINGS.bouncyTap}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-60 ${
                    isDark
                      ? 'bg-[#F59E0B] text-[#09090B] hover:brightness-105'
                      : 'bg-[#14171F] text-white hover:brightness-110'
                  }`}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {mode === 'signup'
                          ? 'Create Account'
                          : mode === 'reset'
                            ? 'Send Reset Link'
                            : 'Sign In'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </motion.button>
              </form>

              {/* Continue as Guest Pill */}
              <motion.button
                type="button"
                onClick={handleGuestMode}
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.975 }}
                transition={MOTION_SPRINGS.bouncyTap}
                className="w-full rounded-2xl py-2.5 text-xs font-bold liquid-glass-pill text-text-secondary hover:text-text-primary transition cursor-pointer"
              >
                Continue as Guest
              </motion.button>
            </div>
          </motion.div>
        </div>
      </main>

      <div className="h-2 shrink-0" aria-hidden="true" />
    </div>
  )
}
