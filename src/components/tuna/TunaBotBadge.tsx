import { AnimatePresence, motion } from 'framer-motion'
import {
  Bot,
  ChevronRight,
  FolderHeart,
  Gauge,
  Grid2x2,
  Mic,
  Sparkles,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTunaBuddy } from '../../hooks/useTunaBuddy'
import type { TunaMood } from '../../types/melodysync'
import { MOTION_SPRINGS } from '../../utils/designTokens'
import { StudioModal } from '../ui/StudioPrimitives'

type CornerKey = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

interface CornerCoords {
  x: number
  y: number
}

interface EscapeSpark {
  id: number
  x: number
  y: number
  dx: number
  dy: number
  glyph: '♪' | '♫'
}

const TUNA_BUTTON_SIZE = 56
const EVASION_RADIUS_PX = 280
const FLEE_COOLDOWN_MS = 460

function computeSafeCorners(vw: number, vh: number): Record<CornerKey, CornerCoords> {
  const isDesktop = vw >= 768
  const leftEdge = isDesktop ? 304 : 16
  const rightEdge = Math.max(leftEdge + 80, vw - TUNA_BUTTON_SIZE - 20)
  const topEdge = isDesktop ? 22 : 76
  const bottomEdge = Math.max(
    topEdge + 80,
    vh - TUNA_BUTTON_SIZE - (isDesktop ? 24 : 96),
  )

  return {
    'bottom-right': { x: rightEdge, y: bottomEdge },
    'bottom-left': { x: leftEdge, y: bottomEdge },
    'top-right': { x: rightEdge, y: topEdge },
    'top-left': { x: leftEdge, y: topEdge },
  }
}

export function TunaBotBadge({
  mood = 'HAPPY',
  sizeClass = 'h-10 w-10',
}: {
  mood?: TunaMood
  sizeClass?: string
}) {
  const glowColor =
    mood === 'EXCITED' || mood === 'CHEER'
      ? 'shadow-[0_0_24px_rgba(16,185,129,0.38)] border-emerald-400/50'
      : mood === 'SAD'
        ? 'shadow-[0_0_24px_rgba(244,63,94,0.35)] border-rose-400/50'
        : 'shadow-[0_0_22px_rgba(245,158,11,0.34)] border-amber/40'

  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl bg-surface-elevated border backdrop-blur-xl ${glowColor} ${sizeClass}`}
    >
      <img
        src="/tuna_bot.png"
        alt="Tuna Bot"
        className="h-4/5 w-4/5 object-contain select-none"
      />
    </div>
  )
}

export function FloatingTunaMascot() {
  const navigate = useNavigate()
  const location = useLocation()
  const { bubble, dismissBubble } = useTunaBuddy()

  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const lastFleeAtRef = useRef(0)
  const sparkCounterRef = useRef(0)
  const timersRef = useRef<number[]>([])

  const [corner, setCorner] = useState<CornerKey>('bottom-right')
  const [flightTilt, setFlightTilt] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [escapeSparks, setEscapeSparks] = useState<EscapeSpark[]>([])
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }))

  useEffect(() => {
    const onResize = () => {
      setViewport({
        vw: window.innerWidth,
        vh: window.innerHeight,
      })
    }
    window.addEventListener('resize', onResize)
    const activeTimers = timersRef.current
    return () => {
      window.removeEventListener('resize', onResize)
      activeTimers.forEach((id) => window.clearTimeout(id))
      activeTimers.length = 0
    }
  }, [])

  const safeCorners = useMemo(
    () => computeSafeCorners(viewport.vw, viewport.vh),
    [viewport.vh, viewport.vw],
  )

  const currentPos = safeCorners[corner]
  const isRightSide = corner === 'bottom-right' || corner === 'top-right'
  const isBottomSide = corner === 'bottom-right' || corner === 'bottom-left'

  const spawnTakeoffSparks = useCallback((originX: number, originY: number) => {
    const nextId = sparkCounterRef.current + 1
    sparkCounterRef.current = nextId
    const created: EscapeSpark[] = [
      {
        id: nextId * 10 + 1,
        x: originX + 20,
        y: originY + 18,
        dx: -24,
        dy: -28,
        glyph: '♪',
      },
      {
        id: nextId * 10 + 2,
        x: originX + 34,
        y: originY + 28,
        dx: 26,
        dy: -22,
        glyph: '♫',
      },
    ]
    setEscapeSparks((prev) => [...prev.slice(-4), ...created])

    const timerId = window.setTimeout(() => {
      const ids = new Set(created.map((s) => s.id))
      setEscapeSparks((prev) => prev.filter((s) => !ids.has(s.id)))
    }, 620)
    timersRef.current.push(timerId)
  }, [])

  const triggerFleeFrom = useCallback(
    (px: number, py: number) => {
      const now = performance.now()
      if (now - lastFleeAtRef.current < FLEE_COOLDOWN_MS) return

      const center = {
        x: currentPos.x + TUNA_BUTTON_SIZE / 2,
        y: currentPos.y + TUNA_BUTTON_SIZE / 2,
      }
      const dist = Math.hypot(center.x - px, center.y - py)
      if (dist > EVASION_RADIUS_PX) return

      // Pick the farthest safe corner from (px, py)
      let bestCorner: CornerKey = corner
      let maxDist = dist
      const keys: CornerKey[] = [
        'bottom-right',
        'bottom-left',
        'top-right',
        'top-left',
      ]
      for (const candidate of keys) {
        if (candidate === corner) continue
        const cPos = safeCorners[candidate]
        const cDist = Math.hypot(
          cPos.x + TUNA_BUTTON_SIZE / 2 - px,
          cPos.y + TUNA_BUTTON_SIZE / 2 - py,
        )
        if (cDist > maxDist) {
          maxDist = cDist
          bestCorner = candidate
        }
      }

      if (bestCorner === corner) return
      lastFleeAtRef.current = now

      const targetPos = safeCorners[bestCorner]
      const horizontalDelta = targetPos.x - currentPos.x
      setFlightTilt(horizontalDelta >= 0 ? 14 : -14)
      spawnTakeoffSparks(currentPos.x, currentPos.y)
      setCorner(bestCorner)

      const tiltTimerId = window.setTimeout(() => {
        setFlightTilt(0)
      }, 420)
      timersRef.current.push(tiltTimerId)
    },
    [corner, currentPos.x, currentPos.y, safeCorners, spawnTakeoffSparks],
  )

  useEffect(() => {
    if (menuOpen) return

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null
      if (target && buttonRef.current?.contains(target)) {
        return
      }
      triggerFleeFrom(e.clientX, e.clientY)
    }

    const onFocusOrKey = (e: Event) => {
      const target = e.target as HTMLElement | null
      if (!target || buttonRef.current?.contains(target)) return
      if (typeof target.getBoundingClientRect !== 'function') return
      const rect = target.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return
      triggerFleeFrom(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      )
    }

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('focusin', onFocusOrKey, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('focusin', onFocusOrKey, true)
    }
  }, [menuOpen, triggerFleeFrom])

  const quickActions = [
    {
      label: 'Ask Tuna AI',
      to: '/aicoach',
      icon: Bot,
    },
    {
      label: 'Guitar Tuner',
      to: '/tuner',
      icon: Mic,
    },
    {
      label: 'Chord Library',
      to: '/chords',
      icon: Grid2x2,
    },
    {
      label: 'Metronome',
      to: '/metronome',
      icon: Gauge,
    },
    {
      label: 'Riff Vault',
      to: '/vault',
      icon: FolderHeart,
    },
  ].filter((item) => item.to !== location.pathname)

  return (
    <>
      {/* Trailing Musical Sparks on Takeoff */}
      <AnimatePresence>
        {escapeSparks.map((spark) => (
          <motion.span
            key={spark.id}
            initial={{ x: spark.x, y: spark.y, opacity: 0.95, scale: 0.9 }}
            animate={{
              x: spark.x + spark.dx,
              y: spark.y + spark.dy,
              opacity: 0,
              scale: 1.35,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[58] font-bold text-amber text-sm select-none"
          >
            {spark.glyph}
          </motion.span>
        ))}
      </AnimatePresence>

      {/* Spring-Gliding Floating Tuna Companion (Active on EVERY route) */}
      <motion.div
        animate={{
          x: currentPos.x,
          y: currentPos.y,
        }}
        transition={{
          type: 'spring',
          stiffness: 240,
          damping: 22,
          mass: 0.85,
        }}
        className="fixed left-0 top-0 z-[59]"
      >
        {/* Contextual Speech Bubble anchored toward viewport interior */}
        <AnimatePresence>
          {bubble.showBubble && bubble.message && !menuOpen && (
            <motion.div
              key={bubble.eventNonce}
              initial={{ opacity: 0, scale: 0.9, y: isBottomSide ? 8 : -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={MOTION_SPRINGS.bouncyTap}
              className={`absolute w-56 rounded-2xl p-3 studio-card-elevated shadow-xl ${
                isRightSide ? 'right-0' : 'left-0'
              } ${isBottomSide ? 'bottom-16' : 'top-16'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs leading-relaxed text-text-primary font-medium">
                  {bubble.message}
                </p>
                <button
                  type="button"
                  onClick={dismissBubble}
                  aria-label="Dismiss Tuna tip"
                  className="shrink-0 rounded-full p-1 text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tactile Liquid Glass Mascot Trigger */}
        <motion.button
          ref={buttonRef}
          type="button"
          onClick={() => setMenuOpen(true)}
          animate={{
            rotate: flightTilt,
            y: [0, -3.5, 0],
          }}
          transition={{
            rotate: { type: 'spring', stiffness: 320, damping: 18 },
            y: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
          }}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.93 }}
          aria-label="Open Tuna Studio Assistant"
          className="relative flex h-14 w-14 items-center justify-center rounded-full studio-card-elevated border border-amber/40 shadow-[0_12px_32px_rgba(245,158,11,0.22)] cursor-pointer group"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-amber/12 opacity-0 group-hover:opacity-100 transition-opacity"
          />
          <img
            src="/tuna_bot.png"
            alt="Tuna Bot"
            className="h-9 w-9 object-contain select-none"
          />
          {bubble.showBubble && (
            <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-amber border-2 border-canvas shadow-[0_0_8px_var(--ms-amber)]" />
          )}
        </motion.button>
      </motion.div>

      {/* Viewport-Safe Quick Studio Modal via Portal */}
      <StudioModal
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <TunaBotBadge
                mood={bubble.mood}
                sizeClass="h-12 w-12"
              />
              <div>
                <h2 className="font-display text-lg font-bold text-text-primary flex items-center gap-1.5">
                  Tuna Studio Buddy
                  <Sparkles className="h-4 w-4 text-amber" />
                </h2>
                <p className="text-xs text-text-muted">
                  Smart companion • Jump to any tool
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close Tuna assistant"
              className="rounded-full p-1.5 liquid-glass-pill text-text-secondary hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {bubble.message && (
            <div className="rounded-2xl bg-amber/10 border border-amber/25 px-3.5 py-2.5 text-xs text-text-primary leading-relaxed">
              {bubble.message}
            </div>
          )}

          <div className="space-y-2">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.to}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    navigate(action.to)
                  }}
                  className="w-full flex items-center justify-between rounded-2xl px-3.5 py-2.5 liquid-glass-pill text-left text-sm font-medium text-text-primary hover:bg-surface-hover transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-amber" />
                    {action.label}
                  </span>
                  <ChevronRight className="h-4 w-4 text-text-muted" />
                </button>
              )
            })}
          </div>
        </div>
      </StudioModal>
    </>
  )
}
