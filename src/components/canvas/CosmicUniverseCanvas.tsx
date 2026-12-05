import { useEffect, useRef } from 'react'
import { useTheme } from '../../hooks/useTheme'

interface CosmicUniverseCanvasProps {
  className?: string
  interactive?: boolean
}

interface Ripple {
  x: number
  y: number
  progress: number
  maxRadius: number
}

const MOTE_COUNT = 54
const MAX_CONNECT_DIST = 128

export function CosmicUniverseCanvas({
  className = '',
  interactive = true,
}: CosmicUniverseCanvasProps) {
  const { isDark } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDarkRef = useRef(isDark)

  useEffect(() => {
    isDarkRef.current = isDark
  }, [isDark])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let prefersReducedMotion = reducedMotionQuery.matches

    // Pre-allocated typed arrays for zero per-frame GC churn
    const mx = new Float32Array(MOTE_COUNT)
    const my = new Float32Array(MOTE_COUNT)
    const vx = new Float32Array(MOTE_COUNT)
    const vy = new Float32Array(MOTE_COUNT)
    const mr = new Float32Array(MOTE_COUNT)
    const mPhase = new Float32Array(MOTE_COUNT)
    const mTone = new Uint8Array(MOTE_COUNT)

    for (let i = 0; i < MOTE_COUNT; i++) {
      mx[i] = Math.random()
      my[i] = Math.random()
      vx[i] = (Math.random() - 0.5) * 0.012
      vy[i] = -(0.005 + Math.random() * 0.012)
      mr[i] = 1.1 + Math.random() * 2.1
      mPhase[i] = Math.random() * Math.PI * 2
      mTone[i] = i % 5 === 0 ? 1 : 0 // 20% warm white/zinc highlights, 80% analog amber
    }

    const ripples: Ripple[] = []
    let targetPointerX = 0.5
    let targetPointerY = 0.42
    let smoothPointerX = 0.5
    let smoothPointerY = 0.42
    let pointerActive = false

    let width = 0
    let height = 0
    let dpr = 1

    const updateSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    updateSize()

    const handlePointerMove = (e: PointerEvent) => {
      if (!interactive || width <= 0 || height <= 0) return
      targetPointerX = Math.max(0, Math.min(1, e.clientX / width))
      targetPointerY = Math.max(0, Math.min(1, e.clientY / height))
      pointerActive = true
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (!interactive || prefersReducedMotion || width <= 0 || height <= 0) return
      const nx = Math.max(0, Math.min(1, e.clientX / width))
      const ny = Math.max(0, Math.min(1, e.clientY / height))
      targetPointerX = nx
      targetPointerY = ny
      pointerActive = true
      if (ripples.length >= 4) ripples.shift()
      ripples.push({
        x: nx,
        y: ny,
        progress: 0,
        maxRadius: Math.min(width, height) * 0.42,
      })
    }

    let rafId: number | null = null
    let lastTimeMs = performance.now()
    let elapsedSec = 0

    const drawFrame = (nowMs: number) => {
      const dark = isDarkRef.current
      const dt = prefersReducedMotion
        ? 0
        : Math.min(0.05, Math.max(0, (nowMs - lastTimeMs) / 1000))
      lastTimeMs = nowMs
      elapsedSec += dt

      // Smooth spring-like pointer easing
      const ease = prefersReducedMotion ? 1 : 1 - Math.exp(-dt * 5.5)
      smoothPointerX += (targetPointerX - smoothPointerX) * ease
      smoothPointerY += (targetPointerY - smoothPointerY) * ease

      const parallaxX = (smoothPointerX - 0.5) * width * 0.04
      const parallaxY = (smoothPointerY - 0.5) * height * 0.03

      // 1. Base Studio Backdrop (#09090B Obsidian or Light Alabaster)
      ctx.fillStyle = dark ? '#09090B' : '#F8F9FA'
      ctx.fillRect(0, 0, width, height)

      // 2. Warm Analog Amber Top Spotlight + Secondary Studio Glow
      const spotlightCenterX = width * 0.5 + parallaxX * 0.7
      const spotlightCenterY = height * 0.06 + parallaxY * 0.5
      const spotlightR = Math.max(width, height) * 0.72
      const topGlow = ctx.createRadialGradient(
        spotlightCenterX,
        spotlightCenterY,
        0,
        spotlightCenterX,
        spotlightCenterY,
        spotlightR,
      )
      if (dark) {
        topGlow.addColorStop(0, 'rgba(245, 158, 11, 0.14)')
        topGlow.addColorStop(0.35, 'rgba(41, 29, 10, 0.28)')
        topGlow.addColorStop(1, 'rgba(9, 9, 11, 0)')
      } else {
        topGlow.addColorStop(0, 'rgba(245, 158, 11, 0.18)')
        topGlow.addColorStop(0.42, 'rgba(255, 243, 214, 0.55)')
        topGlow.addColorStop(1, 'rgba(248, 249, 250, 0)')
      }
      ctx.fillStyle = topGlow
      ctx.fillRect(0, 0, width, height)

      // Subtle ambient lower-right counterbalance glow
      const subGlowX = width * 0.82 - parallaxX * 0.5
      const subGlowY = height * 0.78 - parallaxY * 0.5
      const subGlowR = Math.max(width, height) * 0.45
      const subGlow = ctx.createRadialGradient(subGlowX, subGlowY, 0, subGlowX, subGlowY, subGlowR)
      if (dark) {
        subGlow.addColorStop(0, 'rgba(245, 158, 11, 0.05)')
        subGlow.addColorStop(1, 'rgba(9, 9, 11, 0)')
      } else {
        subGlow.addColorStop(0, 'rgba(217, 119, 6, 0.07)')
        subGlow.addColorStop(1, 'rgba(248, 249, 250, 0)')
      }
      ctx.fillStyle = subGlow
      ctx.fillRect(0, 0, width, height)

      // 3. Gentle Harmonic Wave Ripples (background resonance strings)
      const waveCount = 3
      for (let wIdx = 0; wIdx < waveCount; wIdx++) {
        ctx.beginPath()
        const baseY = height * (0.28 + wIdx * 0.24) + parallaxY * (0.3 + wIdx * 0.15)
        const amp = (14 + wIdx * 6) * (pointerActive ? 1.15 : 1)
        const freq = 0.0042 + wIdx * 0.0014
        const speed = 0.65 + wIdx * 0.22
        const steps = Math.max(24, Math.floor(width / 28))

        for (let s = 0; s <= steps; s++) {
          const px = (s / steps) * width
          const py =
            baseY +
            Math.sin(px * freq + elapsedSec * speed + wIdx * 1.4) * amp +
            Math.cos(px * freq * 0.5 - elapsedSec * 0.4) * (amp * 0.4)
          if (s === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }

        ctx.strokeStyle = dark
          ? `rgba(245, 158, 11, ${0.06 - wIdx * 0.012})`
          : `rgba(217, 119, 6, ${0.08 - wIdx * 0.015})`
        ctx.lineWidth = 1.2
        ctx.stroke()
      }

      // 4. Drifting Golden-Amber Dust Motes & Constellation Links
      for (let i = 0; i < MOTE_COUNT; i++) {
        if (!prefersReducedMotion) {
          mx[i] = (mx[i] + vx[i] * dt + 1) % 1
          my[i] = (my[i] + vy[i] * dt + 1) % 1
        }
      }

      // Faint constellation connections
      ctx.lineWidth = 0.8
      for (let i = 0; i < MOTE_COUNT; i++) {
        const x1 = mx[i] * width + parallaxX * (0.35 + (i % 3) * 0.2)
        const y1 = my[i] * height + parallaxY * (0.35 + (i % 3) * 0.2)

        for (let j = i + 1; j < MOTE_COUNT; j++) {
          const x2 = mx[j] * width + parallaxX * (0.35 + (j % 3) * 0.2)
          const y2 = my[j] * height + parallaxY * (0.35 + (j % 3) * 0.2)
          const dx = x1 - x2
          const dy = y1 - y2
          const distSq = dx * dx + dy * dy

          if (distSq < MAX_CONNECT_DIST * MAX_CONNECT_DIST) {
            const dist = Math.sqrt(distSq)
            const lineAlpha = (1 - dist / MAX_CONNECT_DIST) * (dark ? 0.14 : 0.1)
            ctx.strokeStyle = dark
              ? `rgba(245, 158, 11, ${lineAlpha.toFixed(3)})`
              : `rgba(180, 83, 9, ${lineAlpha.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(x1, y1)
            ctx.lineTo(x2, y2)
            ctx.stroke()
          }
        }
      }

      // Dust motes
      for (let i = 0; i < MOTE_COUNT; i++) {
        const px = mx[i] * width + parallaxX * (0.35 + (i % 3) * 0.2)
        const py = my[i] * height + parallaxY * (0.35 + (i % 3) * 0.2)
        const twinkle = prefersReducedMotion
          ? 0.7
          : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(elapsedSec * 1.8 + mPhase[i]))

        if (mTone[i] === 1) {
          ctx.fillStyle = dark
            ? `rgba(250, 250, 250, ${(0.38 * twinkle).toFixed(3)})`
            : `rgba(82, 82, 91, ${(0.24 * twinkle).toFixed(3)})`
        } else {
          ctx.fillStyle = dark
            ? `rgba(245, 158, 11, ${(0.58 * twinkle).toFixed(3)})`
            : `rgba(217, 119, 6, ${(0.42 * twinkle).toFixed(3)})`
        }

        ctx.beginPath()
        ctx.arc(px, py, mr[i], 0, Math.PI * 2)
        ctx.fill()
      }

      // 5. Interactive Harmonic Tap Ripples
      for (let r = ripples.length - 1; r >= 0; r--) {
        const ripple = ripples[r]
        ripple.progress += dt * 1.15
        if (ripple.progress >= 1) {
          ripples.splice(r, 1)
          continue
        }
        const eased = 1 - Math.pow(1 - ripple.progress, 3)
        const radius = 14 + eased * ripple.maxRadius
        const alpha = (1 - ripple.progress) * (dark ? 0.38 : 0.26)
        ctx.strokeStyle = dark
          ? `rgba(245, 158, 11, ${alpha.toFixed(3)})`
          : `rgba(217, 119, 6, ${alpha.toFixed(3)})`
        ctx.lineWidth = 1.6 * (1 - ripple.progress * 0.5)
        ctx.beginPath()
        ctx.arc(ripple.x * width, ripple.y * height, radius, 0, Math.PI * 2)
        ctx.stroke()
      }

      if (!prefersReducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(drawFrame)
      } else {
        rafId = null
      }
    }

    const startLoop = () => {
      if (rafId !== null) return
      lastTimeMs = performance.now()
      rafId = requestAnimationFrame(drawFrame)
    }

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop()
      } else if (!prefersReducedMotion) {
        startLoop()
      } else {
        drawFrame(performance.now())
      }
    }

    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches
      if (prefersReducedMotion) {
        stopLoop()
        drawFrame(performance.now())
      } else if (!document.hidden) {
        startLoop()
      }
    }

    const handleResize = () => {
      updateSize()
      if (prefersReducedMotion || document.hidden) {
        drawFrame(performance.now())
      }
    }

    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    document.addEventListener('visibilitychange', handleVisibilityChange)
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange)

    if (prefersReducedMotion) {
      drawFrame(performance.now())
    } else if (!document.hidden) {
      startLoop()
    }

    return () => {
      stopLoop()
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange)
    }
  }, [interactive])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 ${className}`}
    />
  )
}

