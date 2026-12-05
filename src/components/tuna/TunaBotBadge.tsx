import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion'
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

interface TrailSpark {
  id: number
  x: number
  y: number
  dx: number
  dy: number
  glyph: '♪' | '♫'
}

const TUNA_SIZE = 72
const EVASION_RADIUS_PX = 280
const FLEE_COOLDOWN_MS = 720

const GRACEFUL_FLIGHT_SPRING = {
  type: 'spring' as const,
  stiffness: 52,
  damping: 18,
  mass: 1.35,
}

function computeSafeCorners(vw: number, vh: number): Record<CornerKey, CornerCoords> {
  const isDesktop = vw >= 768
  const leftEdge = isDesktop ? 304 : 16
  const rightEdge = Math.max(leftEdge + 80, vw - TUNA_SIZE - 22)
  const topEdge = isDesktop ? 22 : 76
  const bottomEdge = Math.max(
    topEdge + 80,
    vh - TUNA_SIZE - (isDesktop ? 24 : 98),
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
  const dropShadow =
    mood === 'EXCITED' || mood === 'CHEER'
      ? 'drop-shadow-[0_6px_16px_rgba(52,199,138,0.42)]'
      : mood === 'SAD'
        ? 'drop-shadow-[0_6px_16px_rgba(244,63,94,0.38)]'
        : 'drop-shadow-[0_6px_16px_rgba(229,154,60,0.40)]'

  return (
    <div className={`relative flex items-center justify-center ${sizeClass}`}>
      <img
        src="/tuna_bot.png"
        alt="Tuna Bot"
        className={`h-full w-full object-contain select-none ${dropShadow}`}
      />
    </div>
  )
}

export function FloatingTunaMascot() {
  const navigate = useNavigate()
  const location = useLocation()
  const { bubble, dismissBubble } = useTunaBuddy()

  const constraintsRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const isDraggingRef = useRef(false)
  const lastFleeAtRef = useRef(0)
  const sparkCounterRef = useRef(0)
  const timersRef = useRef<number[]>([])
  const animControlsRef = useRef<{ stop: () => void }[]>([])

  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }))

  const safeCorners = useMemo(
    () => computeSafeCorners(viewport.vw, viewport.vh),
    [viewport.vh, viewport.vw],
  )

  const initialPos = safeCorners['bottom-right']
  const xMV = useMotionValue(initialPos.x)
  const yMV = useMotionValue(initialPos.y)

  const [corner, setCorner] = useState<CornerKey>('bottom-right')
  const [bubbleOnLeft, setBubbleOnLeft] = useState(true)
  const [flightTilt, setFlightTilt] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [trailSparks, setTrailSparks] = useState<TrailSpark[]>([])

  const stopFlightAnimations = useCallback(() => {
    animControlsRef.current.forEach((ctrl) => ctrl.stop())
    animControlsRef.current = []
  }, [])

  useEffect(() => {
    const onResize = () => {
      const nextVw = window.innerWidth
      const nextVh = window.innerHeight
      setViewport({ vw: nextVw, vh: nextVh })
      const updated = computeSafeCorners(nextVw, nextVh)[corner]
      xMV.set(Math.min(Math.max(12, xMV.get()), updated.x))
      yMV.set(Math.min(Math.max(12, yMV.get()), updated.y))
    }
    window.addEventListener('resize', onResize)
    const activeTimers = timersRef.current
    return () => {
      window.removeEventListener('resize', onResize)
      stopFlightAnimations()
      activeTimers.forEach((id) => window.clearTimeout(id))
      activeTimers.length = 0
    }
  }, [corner, stopFlightAnimations, xMV, yMV])

  const spawnMusicalTrail = useCallback((originX: number, originY: number) => {
    const nextId = sparkCounterRef.current + 1
    sparkCounterRef.current = nextId
    const created: TrailSpark[] = [
      {
        id: nextId * 10 + 1,
        x: originX + 18,
        y: originY + 14,
        dx: -22,
        dy: -26,
        glyph: '♪',
      },
      {
        id: nextId * 10 + 2,
        x: originX + 34,
        y: originY + 26,
        dx: 24,
        dy: -20,
        glyph: '♫',
      },
    ]
    setTrailSparks((prev) => [...prev.slice(-4), ...created])

    const tId = window.setTimeout(() => {
      const ids = new Set(created.map((s) => s.id))
      setTrailSparks((prev) => prev.filter((s) => !ids.has(s.id)))
    }, 680)
    timersRef.current.push(tId)
  }, [])

  const glideToCorner = useCallback(
    (targetCorner: CornerKey) => {
      const target = safeCorners[targetCorner]
      const curX = xMV.get()
      const horizontalDelta = target.x - curX

      stopFlightAnimations()
      spawnMusicalTrail(curX, yMV.get())
      setCorner(targetCorner)
      setBubbleOnLeft(
        targetCorner === 'bottom-right' || targetCorner === 'top-right',
      )
      setFlightTilt(horizontalDelta >= 0 ? 12 : -12)

      const ctrlX = animate(xMV, target.x, GRACEFUL_FLIGHT_SPRING)
      const ctrlY = animate(yMV, target.y, GRACEFUL_FLIGHT_SPRING)
      animControlsRef.current = [ctrlX, ctrlY]

      const tiltResetId = window.setTimeout(() => {
        setFlightTilt(0)
      }, 640)
      timersRef.current.push(tiltResetId)
    },
    [safeCorners, spawnMusicalTrail, stopFlightAnimations, xMV, yMV],
  )

  const checkAndEvade = useCallback(
    (px: number, py: number) => {
      if (isDraggingRef.current || menuOpen) return
      const now = performance.now()
      if (now - lastFleeAtRef.current < FLEE_COOLDOWN_MS) return

      const curX = xMV.get()
      const curY = yMV.get()
      const dist = Math.hypot(curX + TUNA_SIZE / 2 - px, curY + TUNA_SIZE / 2 - py)
      if (dist > EVASION_RADIUS_PX) return

      // Pick the farthest safe corner from the interaction point
      let bestCorner: CornerKey = corner
      let maxDist = dist
      const candidates: CornerKey[] = [
        'bottom-right',
        'bottom-left',
        'top-right',
        'top-left',
      ]
      for (const candidate of candidates) {
        if (candidate === corner) continue
        const pos = safeCorners[candidate]
        const cDist = Math.hypot(
          pos.x + TUNA_SIZE / 2 - px,
          pos.y + TUNA_SIZE / 2 - py,
        )
        if (cDist > maxDist) {
          maxDist = cDist
          bestCorner = candidate
        }
      }

      if (bestCorner === corner) return
      lastFleeAtRef.current = now
      glideToCorner(bestCorner)
    },
    [corner, glideToCorner, menuOpen, safeCorners, xMV, yMV],
  )

  useEffect(() => {
    if (menuOpen) return

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null
      if (target && containerRef.current?.contains(target)) {
        return
      }
      checkAndEvade(e.clientX, e.clientY)
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (!target || containerRef.current?.contains(target)) return
      if (typeof target.getBoundingClientRect !== 'function') return
      const rect = target.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return
      checkAndEvade(rect.left + rect.width / 2, rect.top + rect.height / 2)
    }

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('focusin', onFocusIn, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('focusin', onFocusIn, true)
    }
  }, [checkAndEvade, menuOpen])

  const handleDragStart = () => {
    isDraggingRef.current = true
    stopFlightAnimations()
  }

  const handleDragEnd = () => {
    const centerX = xMV.get() + TUNA_SIZE / 2
    setBubbleOnLeft(centerX > viewport.vw * 0.45)
    const resetId = window.setTimeout(() => {
      isDraggingRef.current = false
    }, 140)
    timersRef.current.push(resetId)
  }

  const handleOpenMenu = () => {
    if (isDraggingRef.current) return
    setMenuOpen(true)
  }

  const quickActions = [
    { label: 'Ask Tuna AI', to: '/aicoach', icon: Bot },
    { label: 'Guitar Tuner', to: '/tuner', icon: Mic },
    { label: 'Chord Library', to: '/chords', icon: Grid2x2 },
    { label: 'Metronome', to: '/metronome', icon: Gauge },
    { label: 'Riff Vault', to: '/vault', icon: FolderHeart },
  ].filter((item) => item.to !== location.pathname)

  return (
    <>
      {/* Viewport Drag Bounds */}
      <div
        ref={constraintsRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-3 md:inset-5 z-0"
      />

      {/* Musical Flight Trail Sparks */}
      <AnimatePresence>
        {trailSparks.map((spark) => (
          <motion.span
            key={spark.id}
            initial={{ x: spark.x, y: spark.y, opacity: 0.92, scale: 0.9 }}
            animate={{
              x: spark.x + spark.dx,
              y: spark.y + spark.dy,
              opacity: 0,
              scale: 1.35,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.62, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[58] font-bold text-amber text-sm select-none"
          >
            {spark.glyph}
          </motion.span>
        ))}
      </AnimatePresence>

      {/* Borderless, Draggable & Gracefully Evasive Floating Tuna Companion */}
      <motion.div
        ref={containerRef}
        drag
        dragConstraints={constraintsRef}
        dragElastic={0.14}
        dragMomentum
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        style={{ x: xMV, y: yMV }}
        whileDrag={{ scale: 1.07 }}
        className="fixed left-0 top-0 z-[59] touch-none"
      >
        <div className="relative">
          {/* Non-Overlapping Speech Bubble Anchored Cleanly Beside 72px Tuna */}
          <AnimatePresence>
            {bubble.showBubble && bubble.message && !menuOpen && (
              <motion.div
                key={bubble.eventNonce}
                initial={{ opacity: 0, scale: 0.9, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: 4 }}
                transition={MOTION_SPRINGS.bouncyTap}
                className={`absolute bottom-1 w-56 sm:w-64 rounded-2xl p-3 studio-card-elevated shadow-xl ${
                  bubbleOnLeft ? 'right-[86px]' : 'left-[86px]'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <p className="text-xs leading-relaxed text-text-primary font-medium">
                    {bubble.message}
                  </p>
                  <button
                    type="button"
                    onClick={dismissBubble}
                    aria-label="Dismiss Tuna tip"
                    className="shrink-0 rounded-full p-1 text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Friendly Waving "Hi! 👋" Sparkle Tag on Greetings */}
          <AnimatePresence>
            {bubble.showBubble &&
              (bubble.mood === 'HAPPY' || bubble.mood === 'CHEER') &&
              !menuOpen && (
                <motion.span
                  key={`hi-${bubble.eventNonce}`}
                  initial={{ opacity: 0, scale: 0.7, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.75, y: -6 }}
                  transition={{ duration: 0.35 }}
                  className="pointer-events-none absolute -top-4 -right-2 rounded-full liquid-glass-pill px-2 py-0.5 text-[10px] font-bold text-text-primary shadow-sm"
                >
                  Hi! 👋
                </motion.span>
              )}
          </AnimatePresence>

          {/* Pure 72px Borderless Character Button with Silky 3.6s Hover & Waving Tilt */}
          <motion.button
            type="button"
            onClick={handleOpenMenu}
            animate={{
              rotate:
                flightTilt !== 0
                  ? flightTilt
                  : bubble.showBubble
                    ? [-4, 7, -3, 5, 0]
                    : 0,
              y: [0, -5, 0],
            }}
            transition={{
              rotate: { duration: 0.85, ease: 'easeInOut' },
              y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
            }}
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.94 }}
            aria-label="Open Tuna Studio Assistant (drag to move)"
            title="Drag to move • Click for quick tools"
            className="relative flex h-[72px] w-[72px] items-center justify-center bg-transparent border-0 p-0 cursor-grab active:cursor-grabbing"
          >
            <img
              src="/tuna_bot.png"
              alt="Tuna Bot"
              draggable={false}
              className="h-[72px] w-[72px] object-contain select-none pointer-events-none drop-shadow-[0_14px_26px_rgba(229,154,60,0.40)]"
            />
            {bubble.showBubble && (
              <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-amber shadow-[0_0_8px_var(--ms-amber)]" />
            )}
          </motion.button>
        </div>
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
              <TunaBotBadge mood={bubble.mood} sizeClass="h-12 w-12" />
              <div>
                <h2 className="font-display text-lg font-bold text-text-primary flex items-center gap-1.5">
                  Tuna Studio Buddy
                  <Sparkles className="h-4 w-4 text-amber" />
                </h2>
                <p className="text-xs text-text-muted">
                  Drag me anywhere • Jump to any tool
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
