import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { lazy, Suspense, useCallback, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { SplashIntro } from './components/layout/SplashIntro'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { TunaBuddyProvider } from './context/TunaBuddyContext'
import { useAuth } from './hooks/useAuth'
import { StudioShell } from './layouts/StudioShell'

const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })),
)
const TunerPage = lazy(() =>
  import('./pages/TunerPage').then((m) => ({ default: m.TunerPage })),
)
const ChordsPage = lazy(() =>
  import('./pages/ChordsPage').then((m) => ({ default: m.ChordsPage })),
)
const MetronomePage = lazy(() =>
  import('./pages/MetronomePage').then((m) => ({ default: m.MetronomePage })),
)
const TunaAiPage = lazy(() =>
  import('./pages/TunaAiPage').then((m) => ({ default: m.TunaAiPage })),
)
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
const VaultPage = lazy(() =>
  import('./pages/VaultPage').then((m) => ({ default: m.VaultPage })),
)

const SPLASH_SESSION_KEY = 'melodysync_splash_seen'

function StudioRouteSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading studio view">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-xl bg-surface-elevated" />
          <div className="h-3.5 w-60 rounded-lg bg-surface-elevated/80" />
        </div>
        <div className="h-9 w-28 rounded-full bg-surface-elevated" />
      </div>
      <div className="h-64 w-full rounded-[22px] studio-card" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="h-32 rounded-[22px] studio-card" />
        <div className="h-32 rounded-[22px] studio-card" />
      </div>
    </div>
  )
}

function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas text-text-primary flex flex-col items-center justify-center gap-3">
        <motion.img
          src="/tuna_bot.png"
          alt="MelodySync"
          animate={{ y: [-5, 5, -5] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="h-16 w-16 object-contain"
        />
        <div className="flex items-center gap-2 text-xs font-medium text-text-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-amber" />
          <span>Syncing studio session...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth()

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas text-text-primary p-6">
          <div className="mx-auto max-w-5xl">
            <StudioRouteSkeleton />
          </div>
        </div>
      }
    >
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<StudioShell />}>
            <Route
              path="/tuner"
              element={
                <Suspense fallback={<StudioRouteSkeleton />}>
                  <TunerPage />
                </Suspense>
              }
            />
            <Route
              path="/chords"
              element={
                <Suspense fallback={<StudioRouteSkeleton />}>
                  <ChordsPage />
                </Suspense>
              }
            />
            <Route
              path="/metronome"
              element={
                <Suspense fallback={<StudioRouteSkeleton />}>
                  <MetronomePage />
                </Suspense>
              }
            />
            <Route
              path="/aicoach"
              element={
                <Suspense fallback={<StudioRouteSkeleton />}>
                  <TunaAiPage />
                </Suspense>
              }
            />
            <Route
              path="/profile"
              element={
                <Suspense fallback={<StudioRouteSkeleton />}>
                  <ProfilePage />
                </Suspense>
              }
            />
            <Route
              path="/vault"
              element={
                <Suspense fallback={<StudioRouteSkeleton />}>
                  <VaultPage />
                </Suspense>
              }
            />
          </Route>
        </Route>
        <Route
          path="*"
          element={
            <Navigate
              to={isLoading || isAuthenticated ? '/tuner' : '/login'}
              replace
            />
          }
        />
      </Routes>
    </Suspense>
  )
}

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== 'true'
  })

  const handleSplashComplete = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, 'true')
    }
    setShowSplash(false)
  }, [])

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthProvider>
            <TunaBuddyProvider>
              <AnimatePresence mode="wait">
                {showSplash && <SplashIntro key="splash" onComplete={handleSplashComplete} />}
              </AnimatePresence>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </TunaBuddyProvider>
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </ThemeProvider>
  )
}

export default App
