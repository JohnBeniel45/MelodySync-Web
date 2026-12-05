import { useEffect, useRef } from 'react'
import { useTheme } from '../../hooks/useTheme'

interface CosmicUniverseCanvasProps {
  interactive?: boolean
  className?: string
}

interface DustMote {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  alpha: number
  phase: number
  hue: 'amber' | 'sky'
}

interface SoundRipple {
  x: number
  y: number
  radius: number
  maxRadius: number
  alpha: number
}

interface MusicSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  glyph: '♪' | '♫'
  size: number
}

interface TrailPoint {
  x: number
  y: number
  age: number
}

const MUSICAL_GLYPHS: readonly ('♪' | '♫')[] = ['♪', '♫']

export function CosmicUniverseCanvas({
  interactive = true,
  className = '',
}: CosmicUniverseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { isDark } = useTheme()
  const isDarkRef = useRef(isDark)

  useEffect(() => {
    isDarkRef.current = isDark
  }, [isDark])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    )

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = 0
    let lastTime = performance.now()
    let isPaused = document.hidden

    const pointer = {
      x: width * 0.5,
      y: height * 0.45,
      active: false,
    }

    const ripples: SoundRipple[] = []
    const sparks: MusicSpark[] = []
    const trail: TrailPoint[] = []

    const computeMoteCount = (w: number, h: number) => {
      if (reducedMotion) return 20
      return Math.min(68, Math.max(28, Math.floor((w * h) / 28000)))
    }

    let motes: DustMote[] = []

    const initMotes = () => {
      const count = computeMoteCount(width, height)
      motes = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.24 - 0.04,
        radius: 1.1 + Math.random() * 2.1,
        alpha: 0.25 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        hue: idx % 5 === 0 ? 'sky' : 'amber',
      }))
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (motes.length === 0) {
        initMotes()
      }
    }

    resize()
    initMotes()

    const spawnTapBurst = (x: number, y: number) => {
      ripples.push(
        { x, y, radius: 10, maxRadius: 195, alpha: 0.52 },
        { x, y, radius: 2, maxRadius: 120, alpha: 0.36 },
      )

      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.7
        const speed = 1.2 + Math.random() * 1.6
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.1,
          life: 0,
          maxLife: 48 + Math.random() * 18,
          glyph: MUSICAL_GLYPHS[i % MUSICAL_GLYPHS.length],
          size: 13 + Math.random() * 5,
        })
      }

      // Gentle radial repulsion on nearby dust motes
      for (const mote of motes) {
        const dx = mote.x - x
        const dy = mote.y - y
        const dist = Math.hypot(dx, dy)
        if (dist > 1 && dist < 170) {
          const force = ((170 - dist) / 170) * 1.4
          mote.vx += (dx / dist) * force
          mote.vy += (dy / dist) * force
        }
      }

      if (ripples.length > 10) ripples.splice(0, ripples.length - 10)
      if (sparks.length > 24) sparks.splice(0, sparks.length - 24)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
      trail.push({ x: e.clientX, y: e.clientY, age: 0 })
      if (trail.length > 18) trail.shift()
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
      if (!reducedMotion) {
        spawnTapBurst(e.clientX, e.clientY)
      }
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    const drawStaticBackdrop = () => {
      const dark = isDarkRef.current
      ctx.clearRect(0, 0, width, height)

      // Subtle atmospheric gradient wash
      const grad = ctx.createRadialGradient(
        width * 0.55,
        height * 0.25,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78,
      )
      if (dark) {
        grad.addColorStop(0, 'rgba(245, 158, 11, 0.08)')
        grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.03)')
        grad.addColorStop(1, 'rgba(9, 9, 11, 0)')
      } else {
        grad.addColorStop(0, 'rgba(217, 119, 6, 0.09)')
        grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.06)')
        grad.addColorStop(1, 'rgba(247, 242, 231, 0)')
      }
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)
    }

    const renderFrame = (now: number) => {
      if (isPaused) return

      const rawDt = now - lastTime
      lastTime = now
      const dtScale = Math.min(2.2, Math.max(0.4, rawDt / 16.67))
      const dark = isDarkRef.current

      drawStaticBackdrop()

      // Soft harmonic sine waves across viewport
      const waveCount = 2
      for (let w = 0; w < waveCount; w++) {
        ctx.beginPath()
        const baseY = height * (0.34 + w * 0.34)
        const amp = 18 + w * 10
        const speed = now * (0.00045 + w * 0.00018)
        for (let x = 0; x <= width; x += 36) {
          const y =
            baseY +
            Math.sin(x * 0.0042 + speed) * amp +
            Math.cos(x * 0.0021 - speed * 0.7) * 9
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = dark
          ? w === 0
            ? 'rgba(245, 158, 11, 0.06)'
            : 'rgba(56, 189, 248, 0.045)'
          : w === 0
            ? 'rgba(217, 119, 6, 0.08)'
            : 'rgba(14, 165, 233, 0.06)'
        ctx.lineWidth = 1.25
        ctx.stroke()
      }

      // Trailing harmonic ribbon behind cursor/touch
      if (interactive && trail.length > 2) {
        for (let i = 0; i < trail.length - 1; i++) {
          const p1 = trail[i]
          const p2 = trail[i + 1]
          p1.age += dtScale
          const progress = i / trail.length
          const alpha = Math.max(0, (1 - p1.age / 24) * progress * 0.36)
          if (alpha <= 0.01) continue
          ctx.beginPath()
          ctx.moveTo(p1.x, p1.y)
          ctx.lineTo(p2.x, p2.y)
          ctx.strokeStyle = dark
            ? `rgba(251, 191, 36, ${alpha.toFixed(3)})`
            : `rgba(217, 119, 6, ${(alpha * 0.9).toFixed(3)})`
          ctx.lineWidth = 1.2 + progress * 2.2
          ctx.lineCap = 'round'
          ctx.stroke()
        }
        while (trail.length > 0 && trail[0].age > 24) {
          trail.shift()
        }
      }

      // Update & draw dust motes with gravity-well attraction toward pointer
      const linkDist = 115
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]
        m.phase += 0.018 * dtScale

        if (!reducedMotion) {
          if (interactive && pointer.active) {
            const dx = pointer.x - m.x
            const dy = pointer.y - m.y
            const dist = Math.hypot(dx, dy)
            if (dist > 28 && dist < 210) {
              const pull = ((210 - dist) / 210) * 0.032 * dtScale
              m.vx += (dx / dist) * pull
              m.vy += (dy / dist) * pull
            }
          }

          // Velocity damping toward calm ambient drift
          m.vx *= 0.985
          m.vy *= 0.985
          if (Math.abs(m.vx) < 0.08) m.vx += Math.cos(m.phase) * 0.004
          if (Math.abs(m.vy) < 0.08) m.vy += Math.sin(m.phase) * 0.004

          m.x += m.vx * dtScale
          m.y += m.vy * dtScale

          if (m.x < -20) m.x = width + 20
          else if (m.x > width + 20) m.x = -20
          if (m.y < -20) m.y = height + 20
          else if (m.y > height + 20) m.y = -20
        }

        const pulseAlpha =
          m.alpha * (0.72 + 0.28 * Math.sin(m.phase))
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2)
        if (m.hue === 'amber') {
          ctx.fillStyle = dark
            ? `rgba(245, 158, 11, ${pulseAlpha.toFixed(3)})`
            : `rgba(217, 119, 6, ${(pulseAlpha * 0.85).toFixed(3)})`
        } else {
          ctx.fillStyle = dark
            ? `rgba(56, 189, 248, ${(pulseAlpha * 0.78).toFixed(3)})`
            : `rgba(14, 165, 233, ${(pulseAlpha * 0.65).toFixed(3)})`
        }
        ctx.fill()

        // Connect neighboring constellation threads
        for (let j = i + 1; j < motes.length; j++) {
          const other = motes[j]
          const dx = m.x - other.x
          const dy = m.y - other.y
          const d2 = dx * dx + dy * dy
          if (d2 < linkDist * linkDist) {
            const strength = 1 - Math.sqrt(d2) / linkDist
            ctx.beginPath()
            ctx.moveTo(m.x, m.y)
            ctx.lineTo(other.x, other.y)
            ctx.strokeStyle = dark
              ? `rgba(245, 158, 11, ${(strength * 0.14).toFixed(3)})`
              : `rgba(217, 119, 6, ${(strength * 0.12).toFixed(3)})`
            ctx.lineWidth = 0.8
            ctx.stroke()
          }
        }

        // Dynamic gravity web line to cursor
        if (interactive && pointer.active) {
          const pdx = m.x - pointer.x
          const pdy = m.y - pointer.y
          const pDist = Math.hypot(pdx, pdy)
          if (pDist < 155) {
            const strength = 1 - pDist / 155
            ctx.beginPath()
            ctx.moveTo(m.x, m.y)
            ctx.lineTo(pointer.x, pointer.y)
            ctx.strokeStyle = dark
              ? `rgba(251, 191, 36, ${(strength * 0.24).toFixed(3)})`
              : `rgba(14, 165, 233, ${(strength * 0.2).toFixed(3)})`
            ctx.lineWidth = 0.9
            ctx.stroke()
          }
        }
      }

      // Concentric soundwave ripples
      for (let r = ripples.length - 1; r >= 0; r--) {
        const rip = ripples[r]
        rip.radius += 3.2 * dtScale
        const progress = rip.radius / rip.maxRadius
        const alpha = Math.max(0, rip.alpha * (1 - progress))
        if (progress >= 1 || alpha <= 0.01) {
          ripples.splice(r, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2)
        ctx.strokeStyle = dark
          ? `rgba(251, 191, 36, ${alpha.toFixed(3)})`
          : `rgba(217, 119, 6, ${(alpha * 0.95).toFixed(3)})`
        ctx.lineWidth = 1.6 * (1 - progress * 0.5)
        ctx.stroke()
      }

      // Floating musical sparks
      for (let s = sparks.length - 1; s >= 0; s--) {
        const sp = sparks[s]
        sp.life += dtScale
        sp.x += sp.vx * dtScale
        sp.y += sp.vy * dtScale
        sp.vy -= 0.015 * dtScale
        sp.vx *= 0.98
        const ratio = 1 - sp.life / sp.maxLife
        if (ratio <= 0.02) {
          sparks.splice(s, 1)
          continue
        }
        ctx.save()
        ctx.font = `600 ${Math.round(sp.size)}px system-ui, -apple-system, sans-serif`
        ctx.fillStyle = dark
          ? `rgba(251, 191, 36, ${(ratio * 0.85).toFixed(3)})`
          : `rgba(217, 119, 6, ${(ratio * 0.85).toFixed(3)})`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(sp.glyph, sp.x, sp.y)
        ctx.restore()
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    const onVisibilityChange = () => {
      isPaused = document.hidden
      if (!isPaused && !reducedMotion) {
        lastTime = performance.now()
        window.cancelAnimationFrame(rafId)
        rafId = window.requestAnimationFrame(renderFrame)
      } else if (isPaused) {
        window.cancelAnimationFrame(rafId)
      }
    }

    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerdown', onPointerDown, { passive: true })
      window.addEventListener('pointerleave', onPointerLeave)
    }

    if (reducedMotion) {
      renderFrame(performance.now())
    } else if (!isPaused) {
      rafId = window.requestAnimationFrame(renderFrame)
    }

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (interactive) {
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerdown', onPointerDown)
        window.removeEventListener('pointerleave', onPointerLeave)
      }
    }
  }, [interactive])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 h-full w-full ${className}`}
    />
  )
}
