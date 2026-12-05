import { motion } from 'framer-motion'
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Crosshair,
  Edit3,
  Flame,
  FolderHeart,
  LogIn,
  LogOut,
  Sparkles,
  Trophy,
  Vibrate,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TunaBotBadge } from '../components/tuna/TunaBotBadge'
import { ScenicThemeToggle } from '../components/ui/ScenicThemeToggle'
import { StudioCard, StudioModal } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { buildDefaultMusicianName } from '../services/profileService'
import { vaultService } from '../services/vaultService'
import type { ThemeMode } from '../types/melodysync'

const TROPHY_MILESTONES = [3, 7, 14, 30, 60, 100] as const

function getLocalTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function ProfilePage() {
  const navigate = useNavigate()
  const {
    profile,
    session,
    isGuest,
    isProfileSyncing,
    streakModalStatus,
    dismissStreakModal,
    openStreakModal,
    logPracticeCheckIn,
    signOut,
    updateDisplayName,
    updatePreferences,
  } = useAuth()
  const { showToast } = useToast()

  const [riffCount, setRiffCount] = useState(0)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [savingName, setSavingName] = useState(false)

  const ownerEmail =
    isGuest || !session?.email ? 'guest' : session.email.trim().toLowerCase()

  useEffect(() => {
    const unsubscribe = vaultService.subscribeToRiffs(
      ownerEmail,
      isGuest,
      (riffs) => {
        setRiffCount(riffs.length)
      },
    )
    return () => unsubscribe()
  }, [isGuest, ownerEmail])

  const displayName =
    profile?.display_name ||
    buildDefaultMusicianName(session?.email ?? '', isGuest)
  const emailLabel = profile?.email || session?.email || 'Guest Musician'
  const streakCount = Math.max(1, profile?.streak_count ?? 1)
  const todayIso = getLocalTodayIso()
  const checkedInToday = profile?.last_streak_date === todayIso

  const nextMilestone =
    TROPHY_MILESTONES.find((m) => streakCount < m) ?? 100
  const milestonePct = Math.min(
    100,
    Math.round((streakCount / nextMilestone) * 100),
  )

  const handleOpenEditName = useCallback(() => {
    setDraftName(displayName)
    setEditModalOpen(true)
  }, [displayName])

  const handleSaveName = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const clean = draftName.trim()
      if (!clean) {
        showToast('Please enter a display name.', 'error')
        return
      }
      setSavingName(true)
      const ok = await updateDisplayName(clean)
      setSavingName(false)
      if (ok) {
        setEditModalOpen(false)
        showToast('Display name updated.', 'success')
      } else {
        showToast('Could not update profile name.', 'error')
      }
    },
    [draftName, showToast, updateDisplayName],
  )

  const handleAfterThemeToggle = useCallback(
    (nextMode: ThemeMode) => {
      void updatePreferences({ theme_preference: nextMode })
    },
    [updatePreferences],
  )

  const handleSignOut = useCallback(async () => {
    await signOut()
    navigate('/login')
  }, [navigate, signOut])

  const referenceHz = profile?.reference_pitch_hz ?? 440
  const preciseNeedle = profile?.precise_needle_mode ?? false
  const hapticFeedback = profile?.haptic_feedback ?? true

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Profile
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              isGuest
                ? 'liquid-glass-pill text-amber'
                : 'bg-emerald-500/12 border border-emerald-500/30 text-emerald-500'
            }`}
          >
            {isGuest ? (
              <>
                <CloudOff className="h-3 w-3" />
                Offline Guest
              </>
            ) : (
              <>
                <Cloud className="h-3 w-3" />
                {isProfileSyncing ? 'Syncing...' : 'Cloud Synced'}
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openStreakModal}
            className="inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3 py-1.5 text-xs font-bold text-amber cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5" />
            {streakCount} Day Streak
          </button>

          {isGuest ? (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3.5 py-1.5 text-xs font-bold text-[#09090B] shadow-sm cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Zero-Scroll Two-Column Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Musician Identity + Appearance & Preferences */}
        <div className="lg:col-span-6 space-y-3.5">
          <StudioCard elevated className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-amber/15 border border-amber/40 font-display text-xl font-bold text-amber shadow-sm">
                  {displayName.trim().charAt(0).toUpperCase() || 'M'}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-bold text-text-primary">
                    {displayName}
                  </h2>
                  <p className="truncate text-xs text-text-muted">{emailLabel}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenEditName}
                className="inline-flex items-center gap-1.5 rounded-full liquid-glass-pill px-3.5 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-hover transition cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5 text-amber" />
                Edit Name
              </button>
            </div>

            <div className="mt-4 pt-3.5 border-t border-glass-border flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-text-secondary">
                Studio Atmosphere
              </span>
              <ScenicThemeToggle onAfterToggle={handleAfterThemeToggle} />
            </div>
          </StudioCard>

          <StudioCard className="p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Audio & Tuner Defaults
            </h3>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-text-primary">
                Default A4 Reference
              </span>
              <div className="flex gap-1.5">
                {[432, 440, 444].map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    onClick={() => void updatePreferences({ reference_pitch_hz: hz })}
                    className={`rounded-full px-2.5 py-1 font-mono text-xs font-bold transition cursor-pointer ${
                      referenceHz === hz
                        ? 'bg-amber text-[#09090B]'
                        : 'liquid-glass-pill text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {hz}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-glass-border">
              <span className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                <Crosshair className="h-4 w-4 text-amber" />
                Precision Tuner Needle (±2¢)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={preciseNeedle}
                onClick={() =>
                  void updatePreferences({ precise_needle_mode: !preciseNeedle })
                }
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  preciseNeedle
                    ? 'bg-emerald-500'
                    : 'bg-surface-hover border border-glass-border'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    preciseNeedle ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-glass-border">
              <span className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                <Vibrate className="h-4 w-4 text-amber" />
                Haptic & Tone Feedback
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={hapticFeedback}
                onClick={() =>
                  void updatePreferences({ haptic_feedback: !hapticFeedback })
                }
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  hapticFeedback
                    ? 'bg-amber'
                    : 'bg-surface-hover border border-glass-border'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    hapticFeedback ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </StudioCard>
        </div>

        {/* Right Column: Practice Streak & Riff Vault Shortcut */}
        <div className="lg:col-span-6 space-y-3.5">
          <StudioCard className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TunaBotBadge mood="HAPPY" sizeClass="h-12 w-12" />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-text-primary">
                      Daily Practice Streak
                    </h3>
                    <span className="rounded-full bg-amber/15 border border-amber/30 px-2 py-0.5 text-[10px] font-bold text-amber">
                      {streakCount} DAYS
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    Next trophy milestone: {nextMilestone} days
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void logPracticeCheckIn()}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  checkedInToday
                    ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-500'
                    : 'bg-amber text-[#09090B] shadow-sm hover:brightness-105'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {checkedInToday ? 'Checked In' : 'Check In'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-text-secondary">
                  <Trophy className="h-3.5 w-3.5 text-amber" />
                  {streakCount} / {nextMilestone} Days
                </span>
                <span className="font-mono text-amber">{milestonePct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-hover border border-glass-border">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${milestonePct}%` }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300"
                />
              </div>
            </div>
          </StudioCard>

          <StudioCard className="p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber/15 border border-amber/30 text-amber">
                <FolderHeart className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-text-primary">
                  Riff Ideas Vault
                </h3>
                <p className="text-xs text-text-muted">
                  {riffCount} {riffCount === 1 ? 'saved riff' : 'saved riffs'} synced
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/vault')}
              className="rounded-full bg-text-primary px-4 py-2 text-xs font-bold text-canvas hover:brightness-110 transition cursor-pointer"
            >
              Open Vault
            </button>
          </StudioCard>
        </div>
      </div>

      {/* Portal Modal: Edit Display Name */}
      <StudioModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={(e) => void handleSaveName(e)} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-primary">
              Edit Display Name
            </h2>
            <button
              type="button"
              onClick={() => setEditModalOpen(false)}
              className="rounded-full p-1.5 liquid-glass-pill text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            maxLength={40}
            autoFocus
            placeholder="Your stage or studio name"
            className="w-full rounded-2xl border border-glass-border bg-surface px-4 py-2.5 text-base sm:text-sm text-text-primary outline-none focus:border-amber"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditModalOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-semibold liquid-glass-pill text-text-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingName}
              className="rounded-full bg-amber px-4 py-2 text-xs font-bold text-[#09090B] shadow-sm hover:brightness-105 cursor-pointer disabled:opacity-60"
            >
              {savingName ? 'Saving...' : 'Save Name'}
            </button>
          </div>
        </form>
      </StudioModal>

      {/* Portal Modal: Tuna Streak Summary (Never clips viewport!) */}
      <StudioModal
        isOpen={streakModalStatus !== null}
        onClose={dismissStreakModal}
        maxWidthClass="max-w-sm"
      >
        <div className="text-center space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={dismissStreakModal}
              aria-label="Close streak modal"
              className="rounded-full p-1.5 liquid-glass-pill text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-amber/15 border border-amber/35 shadow-[0_0_32px_rgba(245,158,11,0.25)]">
            <img
              src="/tuna_bot.png"
              alt="Tuna Bot Streak"
              className="h-14 w-14 object-contain"
            />
          </div>

          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber flex items-center justify-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              {streakModalStatus === 'ANGRY'
                ? 'Tuna Missed You!'
                : streakModalStatus === 'HAPPY'
                  ? 'Streak Powered Up!'
                  : 'Tuna Bot Says Hi!'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-text-primary">
              {streakCount}-Day Practice Streak
            </h2>
            <p className="mt-1.5 text-xs text-text-secondary leading-relaxed">
              Every riff, chord progression, or tuned session keeps your acoustic rhythm sharp.
            </p>
          </div>

          <button
            type="button"
            onClick={dismissStreakModal}
            className="w-full rounded-full bg-amber py-2.5 text-sm font-bold text-[#09090B] shadow-md hover:brightness-105 transition cursor-pointer"
          >
            Keep Playing
          </button>
        </div>
      </StudioModal>
    </div>
  )
}
