import { AnimatePresence, motion } from 'framer-motion'
import {
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudOff,
  Edit3,
  Flame,
  FolderKanban,
  Gauge,
  LogOut,
  Moon,
  Sun,
  Trophy,
  User,
  Vibrate,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { StudioButton, StudioCard, StudioPill } from '../components/ui/StudioPrimitives'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import type { ConcertPitchHz, StreakStatusMode } from '../types/melodysync'
import { MOTION_SPRINGS } from '../utils/designTokens'

const PITCH_OPTIONS: ConcertPitchHz[] = [432, 440, 444]
const MILESTONES = [3, 7, 14, 30, 100] as const

function getLocalTodayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

export function ProfilePage() {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const {
    session,
    profile,
    isGuest,
    isProfileSyncing,
    streakModalStatus,
    openStreakModal,
    dismissStreakModal,
    logPracticeCheckIn,
    updateDisplayName,
    updatePreferences,
    signOut,
  } = useAuth()

  const [isEditNameOpen, setIsEditNameOpen] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const [isSavingName, setIsSavingName] = useState(false)
  const [isCheckingIn, setIsCheckingIn] = useState(false)

  const musicianName = profile?.display_name || (isGuest ? 'Guest Musician' : 'Musician')
  const streakCount = profile?.streak_count ?? 1
  const referencePitchHz = profile?.reference_pitch_hz ?? 440
  const preciseNeedle = profile?.precise_needle_mode ?? false
  const hapticFeedback = profile?.haptic_feedback ?? true
  const checkedInToday = profile?.last_streak_date === getLocalTodayIso()

  const nextMilestone = useMemo(
    () => MILESTONES.find((m) => m > streakCount) ?? 100,
    [streakCount],
  )
  const milestoneProgressPct = Math.min(100, Math.round((streakCount / nextMilestone) * 100))

  const cardMood: StreakStatusMode =
    streakModalStatus ?? (streakCount >= 2 ? 'HAPPY' : 'NORMAL')

  const handleThemeToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark'
    toggleTheme()
    void updatePreferences({ theme_preference: nextTheme })
  }

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault()
    if (!nameInput.trim()) return
    setIsSavingName(true)
    const ok = await updateDisplayName(nameInput)
    setIsSavingName(false)
    if (ok) setIsEditNameOpen(false)
  }

  const handleCheckIn = async () => {
    setIsCheckingIn(true)
    try {
      await logPracticeCheckIn()
    } finally {
      setIsCheckingIn(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="space-y-5">
      {/* Header + Real-Time Firestore Sync Status */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[28px] font-bold tracking-[-0.8px] text-text-primary">
            Profile
          </h2>
          <div className="mt-1 flex items-center gap-2">
            {isGuest ? (
              <StudioPill tone="neutral" className="!py-0.5 !px-2.5 !text-[11px]">
                <CloudOff className="h-3 w-3" />
                Offline Guest Storage
              </StudioPill>
            ) : (
              <StudioPill tone="live" className="!py-0.5 !px-2.5 !text-[11px]">
                <Cloud className={`h-3 w-3 ${isProfileSyncing ? 'animate-pulse' : ''}`} />
                {isProfileSyncing ? 'Syncing Firestore...' : 'Live Cloud Sync • melodysync-d20aa'}
              </StudioPill>
            )}
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          transition={MOTION_SPRINGS.bouncyTap}
          onClick={openStreakModal}
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft border border-amber/35 px-3.5 py-1.5 text-xs font-semibold text-amber cursor-pointer"
        >
          <Flame className="h-3.5 w-3.5" />
          <span>{streakCount} Day Streak</span>
        </motion.button>
      </header>

      {/* Main Profile Card */}
      <StudioCard className="p-6 flex flex-col items-center text-center">
        <div className="h-20 w-20 rounded-full studio-card-elevated border-2 border-amber/60 flex items-center justify-center">
          <User className="h-9 w-9 text-amber" />
        </div>

        <h3 className="mt-3.5 text-xl font-semibold text-text-primary">{musicianName}</h3>
        <p className="mt-0.5 text-xs font-medium text-text-secondary">
          {isGuest ? 'Guest Session (Local Only)' : session?.email}
        </p>
        <p className="mt-1 text-[11px] font-medium text-text-muted">
          Guitarist • MelodySync Studio
        </p>

        <StudioButton
          className="mt-4"
          onClick={() => {
            setNameInput(musicianName)
            setIsEditNameOpen(true)
          }}
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit Profile
        </StudioButton>
      </StudioCard>

      {/* Animated Daily Practice Streak Milestone Card */}
      <StudioCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <motion.div
              animate={{
                y: [-3, 3, -3],
                rotate: cardMood === 'ANGRY' ? [-6, 6, -6] : [-3, 3, -3],
              }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className={`h-14 w-14 rounded-2xl studio-card-elevated border flex items-center justify-center p-1.5 ${
                cardMood === 'ANGRY'
                  ? 'border-error/60'
                  : cardMood === 'HAPPY'
                    ? 'border-amber/60'
                    : 'border-rim'
              }`}
            >
              <img src="/tuna_bot.png" alt="Tuna Streak Mood" className="h-full w-full object-contain" />
            </motion.div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-text-primary">
                  Daily Practice Streak
                </h3>
                <StudioPill
                  tone={
                    cardMood === 'ANGRY'
                      ? 'error'
                      : cardMood === 'HAPPY'
                        ? 'amber'
                        : 'live'
                  }
                  className="!py-0.5 !px-2 !text-[10px]"
                >
                  {cardMood}
                </StudioPill>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                {cardMood === 'ANGRY'
                  ? 'Streak broke! Check in now to retune Tuna.'
                  : `${streakCount} consecutive ${streakCount === 1 ? 'day' : 'days'} • Next trophy: ${nextMilestone} days`}
              </p>
            </div>
          </div>

          <StudioButton
            variant={checkedInToday ? 'secondary' : 'amber'}
            disabled={isCheckingIn}
            onClick={() => void handleCheckIn()}
            className="!px-4 !py-2 !text-xs"
          >
            {checkedInToday ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-live" />
                Checked In Today
              </>
            ) : (
              <>
                <Flame className="h-3.5 w-3.5" />
                {isCheckingIn ? 'Logging...' : "Log Today's Practice"}
              </>
            )}
          </StudioButton>
        </div>

        {/* Milestone Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-text-muted">
            <span className="inline-flex items-center gap-1 font-semibold text-amber">
              <Trophy className="h-3.5 w-3.5" />
              {streakCount} / {nextMilestone} Days
            </span>
            <span>{milestoneProgressPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-surface-elevated overflow-hidden border border-rim">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${milestoneProgressPct}%` }}
              transition={MOTION_SPRINGS.studioCard}
              className="h-full rounded-full bg-gradient-to-r from-amber to-amber-300"
            />
          </div>
        </div>
      </StudioCard>

      {/* Vault Shortcut */}
      <StudioCard className="overflow-hidden">
        <button
          type="button"
          onClick={() => navigate('/vault')}
          className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-surface-elevated/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <div className="h-9 w-9 rounded-[11px] studio-card-elevated flex items-center justify-center">
              <FolderKanban className="h-4 w-4 text-text-primary" />
            </div>
            <span className="text-sm font-semibold text-text-primary">My Song Ideas Vault</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-text-secondary">
            <span>Open</span>
            <ChevronRight className="h-4 w-4 text-text-muted" />
          </div>
        </button>
      </StudioCard>

      {/* Appearance */}
      <StudioCard className="px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="h-9 w-9 rounded-[11px] studio-card-elevated flex items-center justify-center">
            {isDark ? <Moon className="h-4 w-4 text-amber" /> : <Sun className="h-4 w-4 text-amber" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-text-primary">
              {isDark ? 'Night Mode (Obsidian)' : 'Day Mode (Alabaster)'}
            </p>
            <p className="text-xs text-text-secondary">Synced studio appearance</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleThemeToggle}
          aria-label="Toggle Night or Day Mode"
          className={`relative h-8 w-16 rounded-full border p-1 transition-colors cursor-pointer ${
            isDark
              ? 'bg-surface-elevated border-white/15'
              : 'bg-gradient-to-b from-amber-200 to-amber border-amber/50'
          }`}
        >
          <motion.span
            layout
            transition={MOTION_SPRINGS.liquidDock}
            className={`block h-6 w-6 rounded-full bg-white shadow-sm ${
              isDark ? 'ml-auto' : 'mr-auto'
            }`}
          />
        </button>
      </StudioCard>

      {/* Unified A4 Calibration & Tuner Settings */}
      <StudioCard className="divide-y divide-rim overflow-hidden">
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-text-primary">Concert Pitch Baseline</p>
            <span className="font-mono text-xs font-bold text-amber">{referencePitchHz} Hz</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-surface-elevated p-1">
            {PITCH_OPTIONS.map((hz) => {
              const selected = referencePitchHz === hz
              return (
                <button
                  key={hz}
                  type="button"
                  onClick={() => void updatePreferences({ reference_pitch_hz: hz })}
                  className={`relative rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    selected ? 'text-cta-text' : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="pitchBaselinePill"
                      transition={MOTION_SPRINGS.liquidDock}
                      className="absolute inset-0 rounded-lg bg-cta-bg"
                    />
                  )}
                  <span className="relative z-10">{hz} Hz</span>
                </button>
              )
            })}
          </div>
          <input
            type="range"
            min={432}
            max={444}
            step={1}
            value={referencePitchHz}
            onChange={(e) =>
              void updatePreferences({ reference_pitch_hz: Number(e.target.value) })
            }
            aria-label="Concert pitch Hz slider"
            className="w-full accent-amber cursor-pointer"
          />
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="h-9 w-9 rounded-[11px] studio-card-elevated flex items-center justify-center">
              <Gauge className="h-4 w-4 text-text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">Precision Needle Mode</p>
              <p className="text-xs text-text-secondary">Ultra-responsive smoothing</p>
            </div>
          </div>
          <StudioSwitch
            checked={preciseNeedle}
            onToggle={(val) => void updatePreferences({ precise_needle_mode: val })}
          />
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="h-9 w-9 rounded-[11px] studio-card-elevated flex items-center justify-center">
              <Vibrate className="h-4 w-4 text-text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">In-Tune Haptics</p>
              <p className="text-xs text-text-secondary">Tactile tap on pitch match</p>
            </div>
          </div>
          <StudioSwitch
            checked={hapticFeedback}
            onToggle={(val) => void updatePreferences({ haptic_feedback: val })}
          />
        </div>
      </StudioCard>

      {/* Sign Out */}
      <StudioButton
        variant="danger"
        onClick={handleSignOut}
        className="w-full !rounded-[18px] !py-3.5"
      >
        <LogOut className="h-4 w-4" />
        {isGuest ? 'Exit Guest Mode' : 'Sign Out'}
      </StudioButton>

      <p className="text-center text-[11px] text-text-muted pb-2">
        MelodySync Studio Web • Synced with Firebase Project melodysync-d20aa
      </p>

      {/* Edit Display Name Modal */}
      <AnimatePresence>
        {isEditNameOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsEditNameOpen(false)}
          >
            <motion.form
              onSubmit={handleSaveName}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={MOTION_SPRINGS.studioCard}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[24px] studio-card p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-text-primary">Edit Profile Name</h4>
                <button
                  type="button"
                  onClick={() => setIsEditNameOpen(false)}
                  className="text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your musician name"
                className="w-full rounded-xl border border-rim bg-surface-elevated px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-amber"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <StudioButton variant="secondary" onClick={() => setIsEditNameOpen(false)}>
                  Cancel
                </StudioButton>
                <StudioButton type="submit" disabled={isSavingName}>
                  {isSavingName ? 'Saving...' : 'Save'}
                </StudioButton>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tuna Streak Mascot Modal */}
      <AnimatePresence>
        {streakModalStatus && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={dismissStreakModal}
          >
            <motion.div
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.84, opacity: 0 }}
              transition={MOTION_SPRINGS.bouncyTap}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[28px] studio-card p-7 flex flex-col items-center text-center"
            >
              <motion.img
                src="/tuna_bot.png"
                alt="Tuna Mascot"
                animate={{
                  y: [-5, 5, -5],
                  rotate: streakModalStatus === 'ANGRY' ? [-6, 6, -6] : [-4, 4, -4],
                }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                className="h-28 w-28 object-contain"
              />
              <h4
                className={`mt-4 text-xl font-bold ${
                  streakModalStatus === 'ANGRY' ? 'text-error' : 'text-amber'
                }`}
              >
                {streakModalStatus === 'ANGRY'
                  ? 'TUNA BOT IS MAD!'
                  : streakModalStatus === 'HAPPY'
                    ? 'PRACTICE STREAK!'
                    : 'TUNA BOT SAYS HI!'}
              </h4>
              <p className="mt-2.5 text-sm text-text-secondary leading-relaxed">
                {streakModalStatus === 'ANGRY'
                  ? 'You broke your rhythm! My digital strings are untuned. Grab your instrument and practice right now!'
                  : streakModalStatus === 'HAPPY'
                    ? `You reached a ${streakCount}-day streak! Keep strumming and keep Tuna smiling!`
                    : `Current streak: ${streakCount} days. Consistent practice builds mastery!`}
              </p>
              <StudioButton
                variant={streakModalStatus === 'ANGRY' ? 'danger' : 'primary'}
                onClick={dismissStreakModal}
                className="mt-6 w-full !rounded-[14px] !py-3"
              >
                {streakModalStatus === 'ANGRY' ? 'I Will Practice Now!' : "Let's Keep Strumming!"}
              </StudioButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function StudioSwitch({
  checked,
  onToggle,
}: {
  checked: boolean
  onToggle: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onToggle(!checked)}
      className={`relative h-8 w-14 rounded-full border p-1 transition-colors cursor-pointer ${
        checked ? 'bg-live border-live/60' : 'bg-surface-elevated border-rim'
      }`}
    >
      <motion.span
        layout
        transition={MOTION_SPRINGS.liquidDock}
        className={`block h-6 w-6 rounded-full bg-white shadow-sm ${
          checked ? 'ml-auto' : 'mr-auto'
        }`}
      />
    </button>
  )
}
