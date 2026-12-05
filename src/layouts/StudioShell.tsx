import { AnimatePresence, motion } from 'framer-motion'
import {
  Flame,
  FolderKanban,
  Gauge,
  Grid2x2,
  LogIn,
  Moon,
  SlidersVertical,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CosmicUniverseCanvas } from '../components/canvas/CosmicUniverseCanvas'
import { FloatingTunaMascot } from '../components/tuna/TunaBotBadge'
import { StudioButton } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { MOTION_SPRINGS } from '../utils/designTokens'

const PRIMARY_TABS = [
  { path: '/tuner', label: 'Tuner', icon: SlidersVertical },
  { path: '/chords', label: 'Chords', icon: Grid2x2 },
  { path: '/metronome', label: 'Metronome', icon: Gauge },
  { path: '/aicoach', label: 'AI Coach', icon: Sparkles },
  { path: '/profile', label: 'Profile', icon: User },
] as const

export function StudioShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isDark, toggleTheme } = useTheme()
  const { session, profile, isGuest, signOut, updatePreferences, openStreakModal } = useAuth()
  const { onRouteChanged } = useTunaBuddy()

  useEffect(() => {
    onRouteChanged(location.pathname)
  }, [location.pathname, onRouteChanged])

  const handleToggleTheme = () => {
    const nextTheme = isDark ? 'light' : 'dark'
    toggleTheme()
    void updatePreferences({ theme_preference: nextTheme })
  }

  const handleSwitchToSignIn = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  const displayName = profile?.display_name || (isGuest ? 'Guest Musician' : 'Musician')
  const streakCount = profile?.streak_count ?? 1

  return (
    <div className="relative min-h-screen bg-canvas text-text-primary flex flex-col md:flex-row overflow-x-hidden">
      {/* 60fps Obsidian / Alabaster Cosmic Universe Canvas Backdrop */}
      <CosmicUniverseCanvas />

      {/* Desktop Studio Sidebar */}
      <aside className="hidden md:flex md:w-72 md:flex-col md:justify-between md:fixed md:inset-y-0 md:left-0 z-30 border-r border-rim bg-surface/75 backdrop-blur-2xl px-4 py-6">
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-2">
            <div className="h-10 w-10 rounded-full studio-card-elevated border border-amber/40 flex items-center justify-center overflow-hidden">
              <img src="/tuna_bot.png" alt="MelodySync" className="h-7 w-7 object-contain" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-text-primary leading-tight">
                MelodySync
              </h1>
              <p className="text-[11px] font-medium text-text-muted tracking-wide">
                Tune • Groove • Create
              </p>
            </div>
          </div>

          {/* Primary Navigation Links */}
          <nav className="space-y-1.5" aria-label="Studio Navigation">
            {PRIMARY_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = location.pathname === tab.path
              return (
                <NavLink
                  key={tab.path}
                  to={tab.path}
                  className="relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors"
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktopNavCapsule"
                      transition={MOTION_SPRINGS.liquidDock}
                      className="absolute inset-0 rounded-2xl studio-dock-capsule"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 ${
                      isActive ? 'text-amber' : 'text-text-muted'
                    }`}
                  />
                  <span
                    className={`relative z-10 ${
                      isActive ? 'text-text-primary' : 'text-text-secondary'
                    }`}
                  >
                    {tab.label}
                  </span>
                </NavLink>
              )
            })}

            <NavLink
              to="/vault"
              className="relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors"
            >
              {location.pathname === '/vault' && (
                <motion.span
                  layoutId="desktopNavCapsule"
                  transition={MOTION_SPRINGS.liquidDock}
                  className="absolute inset-0 rounded-2xl studio-dock-capsule"
                />
              )}
              <FolderKanban
                className={`relative z-10 h-4 w-4 ${
                  location.pathname === '/vault' ? 'text-amber' : 'text-text-muted'
                }`}
              />
              <span
                className={`relative z-10 ${
                  location.pathname === '/vault' ? 'text-text-primary' : 'text-text-secondary'
                }`}
              >
                Riff Vault
              </span>
            </NavLink>
          </nav>
        </div>

        {/* Live User Profile Card + Guest Sync CTA + Theme Toggle */}
        <div className="space-y-3">
          <div className="rounded-[20px] studio-card p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
              >
                <div className="h-9 w-9 rounded-full studio-card-elevated border border-amber/40 flex items-center justify-center shrink-0 text-xs font-bold text-amber">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-text-primary truncate group-hover:text-amber transition-colors">
                    {displayName}
                  </p>
                  <p className="text-[11px] text-text-muted truncate">
                    {isGuest ? 'Offline Guest Mode' : session?.email}
                  </p>
                </div>
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                transition={MOTION_SPRINGS.bouncyTap}
                onClick={() => {
                  navigate('/profile')
                  openStreakModal()
                }}
                title="Daily Practice Streak"
                className="inline-flex items-center gap-1 rounded-full bg-amber-soft border border-amber/35 px-2.5 py-1 text-[11px] font-bold text-amber shrink-0 cursor-pointer"
              >
                <Flame className="h-3 w-3" />
                <span>{streakCount}</span>
              </motion.button>
            </div>

            {isGuest && (
              <StudioButton
                variant="amber"
                onClick={() => void handleSwitchToSignIn()}
                className="w-full !py-2 !px-3 !text-xs !rounded-xl"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In to Sync
              </StudioButton>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={MOTION_SPRINGS.bouncyTap}
            onClick={handleToggleTheme}
            className="w-full flex items-center justify-between rounded-2xl studio-card-elevated px-3.5 py-2.5 text-xs font-semibold text-text-primary cursor-pointer"
          >
            <span>{isDark ? 'Obsidian Dark' : 'Alabaster Day'}</span>
            {isDark ? (
              <Moon className="h-4 w-4 text-amber" />
            ) : (
              <Sun className="h-4 w-4 text-amber" />
            )}
          </motion.button>
        </div>
      </aside>

      {/* Mobile Top Studio Header */}
      <header className="md:hidden relative z-20 flex items-center justify-between px-4 pt-3.5 pb-1">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full studio-card-elevated border border-amber/40 flex items-center justify-center">
            <img src="/tuna_bot.png" alt="MelodySync" className="h-5 w-5 object-contain" />
          </div>
          <span className="text-sm font-extrabold tracking-tight text-text-primary">
            MelodySync
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isGuest && (
            <button
              type="button"
              onClick={() => void handleSwitchToSignIn()}
              className="inline-flex items-center gap-1 rounded-full bg-amber text-[#1A1000] px-2.5 py-1 text-[11px] font-bold cursor-pointer"
            >
              <LogIn className="h-3 w-3" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/vault')}
            aria-label="Open Riff Vault"
            className={`h-8 w-8 rounded-full studio-card-elevated flex items-center justify-center cursor-pointer ${
              location.pathname === '/vault' ? 'border-amber/60 text-amber' : 'text-text-secondary'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              navigate('/profile')
              openStreakModal()
            }}
            className="inline-flex items-center gap-1 rounded-full bg-amber-soft border border-amber/35 px-2.5 py-1 text-[11px] font-bold text-amber cursor-pointer"
          >
            <Flame className="h-3 w-3" />
            <span>{streakCount}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Toggle theme"
            className="h-8 w-8 rounded-full studio-card-elevated flex items-center justify-center text-amber cursor-pointer"
          >
            {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 md:pl-72 pb-28 md:pb-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-3 sm:pt-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.985 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="gpu-layer"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Liquid Glass Bottom Dock */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 px-4 pb-4 pt-2 pointer-events-none">
        <nav
          aria-label="Mobile Studio Dock"
          className="pointer-events-auto mx-auto max-w-md h-[58px] rounded-[29px] studio-dock-glass grid grid-cols-5 p-1"
        >
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = location.pathname === tab.path
            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                className="relative flex flex-col items-center justify-center rounded-[25px] select-none"
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileDockCapsule"
                    transition={MOTION_SPRINGS.liquidDock}
                    className="absolute inset-0 rounded-[25px] studio-dock-capsule"
                  />
                )}
                <motion.div
                  animate={{ scale: isActive ? 1.06 : 0.96 }}
                  transition={MOTION_SPRINGS.bouncyTap}
                  className="relative z-10 flex flex-col items-center justify-center"
                >
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      isActive ? 'text-amber' : 'text-text-muted'
                    }`}
                  />
                  <span
                    className={`mt-0.5 text-[10px] leading-none ${
                      isActive ? 'font-bold text-text-primary' : 'font-medium text-text-muted'
                    }`}
                  >
                    {tab.label}
                  </span>
                </motion.div>
              </NavLink>
            )
          })}
        </nav>
      </div>

      {/* Persistent Draggable Floating Tuna Mascot */}
      <FloatingTunaMascot />
    </div>
  )
}
