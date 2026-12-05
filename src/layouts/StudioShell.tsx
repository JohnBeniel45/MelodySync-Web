import { AnimatePresence, motion } from 'framer-motion'
import {
  Flame,
  FolderHeart,
  Gauge,
  Grid2x2,
  LogIn,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CosmicUniverseCanvas } from '../components/canvas/CosmicUniverseCanvas'
import { FloatingTunaMascot } from '../components/tuna/TunaBotBadge'
import { ScenicThemeToggle } from '../components/ui/ScenicThemeToggle'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { useTunaBuddy } from '../hooks/useTunaBuddy'
import { buildDefaultMusicianName } from '../services/profileService'
import type { ThemeMode } from '../types/melodysync'
import { MOTION_SPRINGS } from '../utils/designTokens'

interface NavItem {
  to: string
  label: string
  shortLabel: string
  icon: typeof SlidersHorizontal
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  { to: '/tuner', label: 'Tuner', shortLabel: 'Tuner', icon: SlidersHorizontal },
  { to: '/chords', label: 'Chords', shortLabel: 'Chords', icon: Grid2x2 },
  { to: '/metronome', label: 'Metronome', shortLabel: 'Tempo', icon: Gauge },
  { to: '/aicoach', label: 'Tuna AI', shortLabel: 'Tuna AI', icon: Sparkles },
  { to: '/profile', label: 'Profile', shortLabel: 'Profile', icon: User },
  { to: '/vault', label: 'Riff Vault', shortLabel: 'Vault', icon: FolderHeart },
]

const MOBILE_DOCK_ITEMS: NavItem[] = [
  { to: '/tuner', label: 'Tuner', shortLabel: 'Tuner', icon: SlidersHorizontal },
  { to: '/chords', label: 'Chords', shortLabel: 'Chords', icon: Grid2x2 },
  { to: '/metronome', label: 'Metronome', shortLabel: 'Tempo', icon: Gauge },
  { to: '/aicoach', label: 'Tuna AI', shortLabel: 'Tuna AI', icon: Sparkles },
  { to: '/vault', label: 'Riff Vault', shortLabel: 'Vault', icon: FolderHeart },
]

export function StudioShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const { profile, session, isGuest, updatePreferences } = useAuth()
  const { onRouteChanged } = useTunaBuddy()

  useEffect(() => {
    onRouteChanged(location.pathname)
  }, [location.pathname, onRouteChanged])

  const handleAfterThemeToggle = useCallback(
    (nextMode: ThemeMode) => {
      void updatePreferences({ theme_preference: nextMode })
    },
    [updatePreferences],
  )

  const displayName =
    profile?.display_name ||
    buildDefaultMusicianName(session?.email ?? '', isGuest)
  const emailLabel = profile?.email || session?.email || 'Guest Studio'
  const streakCount = profile?.streak_count ?? 0
  const initials = displayName.trim().charAt(0).toUpperCase() || 'G'

  return (
    <div
      className={`relative min-h-[100dvh] w-full overflow-x-hidden bg-canvas text-text-primary flex flex-col md:flex-row selection:bg-amber/25 ${
        isDark ? 'dark' : ''
      }`}
    >
      {/* Living Gravity-Well Canvas Behind Entire Workspace */}
      <CosmicUniverseCanvas interactive />

      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-72 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-[100dvh] z-20 p-3.5">
        <div className="flex h-full flex-col justify-between rounded-[26px] studio-card-elevated p-4">
          <div className="space-y-5">
            {/* Brand Header */}
            <Link
              to="/tuner"
              className="flex items-center gap-3 px-1.5 py-1 rounded-2xl hover:bg-surface-hover/60 transition"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber/12 border border-amber/30">
                <img
                  src="/tuna_bot.png"
                  alt="MelodySync"
                  className="h-7 w-7 object-contain"
                />
              </div>
              <div className="min-w-0">
                <span className="block font-display text-lg font-bold tracking-tight text-text-primary leading-tight">
                  MelodySync
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
                  Acoustic Studio
                </span>
              </div>
            </Link>

            {/* Primary Navigation */}
            <nav aria-label="Primary studio navigation" className="space-y-1.5">
              {DESKTOP_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'text-text-primary'
                        : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover/50'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-active-capsule"
                        transition={MOTION_SPRINGS.liquidDock}
                        className="absolute inset-0 rounded-2xl studio-dock-capsule"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-4 w-4 ${
                        active ? 'text-amber' : 'text-text-muted'
                      }`}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Bottom User & Theme Controls */}
          <div className="space-y-3 pt-4 border-t border-glass-border">
            {isGuest && (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold bg-amber text-[#09090B] shadow-md hover:brightness-105 transition cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In to Sync Cloud
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="w-full flex items-center justify-between gap-2.5 rounded-2xl p-2.5 liquid-glass-pill text-left hover:bg-surface-hover transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber/18 border border-amber/35 font-display text-sm font-bold text-amber">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-text-primary">
                    {displayName}
                  </p>
                  <p className="truncate text-[10px] text-text-muted">
                    {isGuest ? 'Offline Guest' : emailLabel}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber/15 border border-amber/30 px-2 py-0.5 text-[11px] font-bold text-amber">
                <Flame className="h-3 w-3" />
                {streakCount}
              </span>
            </button>

            <ScenicThemeToggle
              onAfterToggle={handleAfterThemeToggle}
              className="w-full"
            />
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 px-3 pt-2.5">
        <div className="flex items-center justify-between rounded-2xl studio-dock-glass px-3.5 py-2">
          <Link to="/tuner" className="flex items-center gap-2">
            <img
              src="/tuna_bot.png"
              alt="MelodySync"
              className="h-7 w-7 object-contain"
            />
            <span className="font-display text-base font-bold text-text-primary">
              MelodySync
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              aria-label="Open profile and streak"
              className="inline-flex items-center gap-1 rounded-full liquid-glass-pill px-2.5 py-1 text-xs font-bold text-amber cursor-pointer"
            >
              <Flame className="h-3.5 w-3.5" />
              {streakCount}
            </button>
            <ScenicThemeToggle
              compact
              onAfterToggle={handleAfterThemeToggle}
            />
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 min-w-0 px-3 sm:px-5 lg:px-6 pt-3 pb-28 lg:pb-6 md:py-4 md:h-[100dvh] md:overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Liquid Glass Floating Dock */}
      <nav
        aria-label="Mobile studio dock"
        className="md:hidden fixed bottom-0 inset-x-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] z-40"
      >
        <div className="mx-auto max-w-md flex items-center justify-between gap-1 rounded-[26px] studio-dock-glass p-1.5">
          {MOBILE_DOCK_ITEMS.map((item) => {
            const Icon = item.icon
            const active = location.pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 rounded-[20px] py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-text-primary' : 'text-text-secondary'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-lens-pill"
                    transition={MOTION_SPRINGS.liquidDock}
                    className="absolute inset-0 rounded-[20px] studio-dock-capsule"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 ${
                    active ? 'text-amber' : 'text-text-muted'
                  }`}
                />
                <span className="relative z-10 truncate">{item.shortLabel}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Evasive Liquid Glass Tuna Mascot active on every route */}
      <FloatingTunaMascot />
    </div>
  )
}
