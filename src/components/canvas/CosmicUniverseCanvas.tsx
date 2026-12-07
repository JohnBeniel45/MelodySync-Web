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
  baseVx: number
  baseVy: number
  radius: number
  alpha: number
  phase: number
  hue: 'amber' | 'indigo' | 'emerald'
}

type MotifKind = 'guitar' | 'pick' | 'treble' | 'beamed' | 'single'

interface FloatingMotif {
  kind: MotifKind
  x: number
  y: number
  vx: number
  vy: number
  baseVx: number
  baseVy: number
  angle: number
  spin: number
  scale: number
  phase: number
  hue: 'amber' | 'indigo'
}

interface SoundRipple {
  x: number
  y: number
  radius: number
  maxRadius: number
  alpha: number
  tone: 'amber' | 'indigo' | 'emerald'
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
  speed: number
  age: number
}

const MUSICAL_GLYPHS: readonly ('♪' | '♫')[] = ['♪', '♫']
const MOTIF_KINDS: readonly MotifKind[] = [
  'guitar',
  'pick',
  'treble',
  'beamed',
  'single',
]

function drawGuitarVector(
  ctx: CanvasRenderingContext2D,
  strokeColor: string,
  fillColor: string,
) {
  ctx.strokeStyle = strokeColor
  ctx.fillStyle = fillColor
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Acoustic body silhouette (upper bout -> waist -> lower bout)
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.bezierCurveTo(13, -14, 15, -2, 8, 3)
  ctx.bezierCurveTo(18, 9, 19, 26, 0, 26)
  ctx.bezierCurveTo(-19, 26, -18, 9, -8, 3)
  ctx.bezierCurveTo(-15, -2, -13, -14, 0, -14)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Soundhole
  ctx.beginPath()
  ctx.arc(0, 1, 4.4, 0, Math.PI * 2)
  ctx.stroke()

  // Bridge
  ctx.beginPath()
  ctx.moveTo(-5.5, 14)
  ctx.lineTo(5.5, 14)
  ctx.stroke()

  // Neck + Headstock
  ctx.beginPath()
  ctx.rect(-2.4, -36, 4.8, 22)
  ctx.stroke()

  ctx.beginPath()
  ctx.roundRect(-4.2, -45, 8.4, 9, 2)
  ctx.fill()
  ctx.stroke()
}

function drawPickVector(
  ctx: CanvasRenderingContext2D,
  strokeColor: string,
  fillColor: string,
) {
  ctx.strokeStyle = strokeColor
  ctx.fillStyle = fillColor
  ctx.lineWidth = 1.6

  ctx.beginPath()
  ctx.moveTo(0, 15)
  ctx.bezierCurveTo(-12, 5, -14, -10, 0, -13)
  ctx.bezierCurveTo(14, -10, 12, 5, 0, 15)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Subtle inner rim
  ctx.beginPath()
  ctx.arc(0, -2, 4.5, 0.2, Math.PI - 0.2)
  ctx.stroke()
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: FloatingMotif,
  dark: boolean,
  proximityBoost: number,
) {
  const baseAlpha = 0.28 + proximityBoost * 0.22 // ~70% transparent at rest
  const strokeColor =
    motif.hue === 'amber'
      ? dark
        ? '#E4E4E7'
        : '#B45309'
      : dark
        ? '#A1A1AA'
        : '#3B82F6'
  const fillColor =
    motif.hue === 'amber'
      ? dark
        ? 'rgba(255, 255, 255, 0.06)'
        : 'rgba(217, 119, 6, 0.10)'
      : dark
        ? 'rgba(255, 255, 255, 0.04)'
        : 'rgba(59, 130, 246, 0.08)'

  ctx.save()
  ctx.translate(motif.x, motif.y)
  ctx.rotate(motif.angle)
  ctx.scale(motif.scale, motif.scale)
  ctx.globalAlpha = Math.min(0.54, baseAlpha)

  if (motif.kind === 'guitar') {
    drawGuitarVector(ctx, strokeColor, fillColor)
  } else if (motif.kind === 'pick') {
    drawPickVector(ctx, strokeColor, fillColor)
  } else {
    ctx.fillStyle = strokeColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (motif.kind === 'treble') {
      ctx.font = '600 34px Georgia, serif'
      ctx.fillText('𝄞', 0, 0)
    } else if (motif.kind === 'beamed') {
      ctx.font = '700 26px system-ui, -apple-system, sans-serif'
      ctx.fillText('♫', 0, 0)
    } else {
      ctx.font = '700 26px system-ui, -apple-system, sans-serif'
      ctx.fillText('♪', 0, 0)
    }
  }

  ctx.restore()
}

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
      lastX: width * 0.5,
      lastY: height * 0.45,
      speed: 0,
      active: false,
    }

    const ripples: SoundRipple[] = []
    const sparks: MusicSpark[] = []
    const trail: TrailPoint[] = []

    let motes: DustMote[] = []
    let motifs: FloatingMotif[] = []

    const initScene = () => {
      const moteCount = reducedMotion
        ? 20
        : Math.min(64, Math.max(28, Math.floor((width * height) / 28000)))
      motes = Array.from({ length: moteCount }, (_, idx) => {
        const bvx = (Math.random() - 0.5) * 0.22
        const bvy = (Math.random() - 0.5) * 0.18 - 0.03
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: bvx,
          vy: bvy,
          baseVx: bvx,
          baseVy: bvy,
          radius: 1.1 + Math.random() * 1.9,
          alpha: 0.22 + Math.random() * 0.42,
          phase: Math.random() * Math.PI * 2,
          hue: idx % 7 === 0 ? 'emerald' : idx % 3 === 0 ? 'indigo' : 'amber',
        }
      })

      const motifCount = reducedMotion
        ? 8
        : Math.min(18, Math.max(10, Math.floor((width * height) / 92000)))
      motifs = Array.from({ length: motifCount }, (_, idx) => {
        const bvx = (Math.random() - 0.5) * 0.18
        const bvy = -0.06 - Math.random() * 0.12
        const depthFar = idx % 2 === 0
        return {
          kind: MOTIF_KINDS[idx % MOTIF_KINDS.length],
          x: Math.random() * width,
          y: Math.random() * height,
          vx: bvx,
          vy: bvy,
          baseVx: bvx,
          baseVy: bvy,
          angle: (Math.random() - 0.5) * 0.6,
          spin: (Math.random() - 0.5) * 0.004,
          scale: depthFar ? 0.72 + Math.random() * 0.18 : 0.95 + Math.random() * 0.24,
          phase: Math.random() * Math.PI * 2,
          hue: idx % 3 === 0 ? 'indigo' : 'amber',
        }
      })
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
        initScene()
      }
    }

    resize()
    initScene()

    const spawnTapBurst = (x: number, y: number) => {
      ripples.push(
        { x, y, radius: 8, maxRadius: 235, alpha: 0.48, tone: 'amber' },
        { x, y, radius: 2, maxRadius: 165, alpha: 0.36, tone: 'indigo' },
        { x, y, radius: 1, maxRadius: 105, alpha: 0.32, tone: 'emerald' },
      )

      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.65
        const speed = 1.2 + Math.random() * 1.4
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.05,
          life: 0,
          maxLife: 54 + Math.random() * 16,
          glyph: MUSICAL_GLYPHS[i % MUSICAL_GLYPHS.length],
          size: 13 + Math.random() * 4,
        })
      }

      for (const mote of motes) {
        const dx = mote.x - x
        const dy = mote.y - y
        const dist = Math.hypot(dx, dy)
        if (dist > 1 && dist < 200) {
          const force = ((200 - dist) / 200) * 1.6
          mote.vx += (dx / dist) * force
          mote.vy += (dy / dist) * force
        }
      }

      for (const motif of motifs) {
        const dx = motif.x - x
        const dy = motif.y - y
        const dist = Math.hypot(dx, dy)
        if (dist > 1 && dist < 240) {
          const force = ((240 - dist) / 240) * 1.1
          motif.vx += (dx / dist) * force
          motif.vy += (dy / dist) * force
        }
      }

      if (ripples.length > 15) ripples.splice(0, ripples.length - 15)
      if (sparks.length > 28) sparks.splice(0, sparks.length - 28)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return
      const dx = e.clientX - pointer.lastX
      const dy = e.clientY - pointer.lastY
      const instantSpeed = Math.min(48, Math.hypot(dx, dy))
      pointer.lastX = e.clientX
      pointer.lastY = e.clientY
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.speed = pointer.speed * 0.6 + instantSpeed * 0.4
      pointer.active = true

      trail.push({
        x: e.clientX,
        y: e.clientY,
        speed: pointer.speed,
        age: 0,
      })
      if (trail.length > 22) trail.shift()
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.lastX = e.clientX
      pointer.lastY = e.clientY
      pointer.active = true
      if (!reducedMotion) {
        spawnTapBurst(e.clientX, e.clientY)
      }
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    const drawAtmosphericWash = () => {
      const dark = isDarkRef.current
      ctx.clearRect(0, 0, width, height)

      // Clean deep nocturnal gradient (no muddy yellow center haze)
      const grad = ctx.createRadialGradient(
        width * 0.72,
        height * 0.18,
        30,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85,
      )
      if (dark) {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.035)')
        grad.addColorStop(0.55, 'rgba(18, 18, 22, 0.02)')
        grad.addColorStop(1, 'rgba(9, 9, 11, 0)')
      } else {
        grad.addColorStop(0, 'rgba(217, 119, 6, 0.065)')
        grad.addColorStop(0.5, 'rgba(91, 124, 250, 0.04)')
        grad.addColorStop(1, 'rgba(249, 247, 242, 0)')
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

      drawAtmosphericWash()

      // Undulating acoustic wave strings across background
      for (let w = 0; w < 3; w++) {
        ctx.beginPath()
        const baseY = height * (0.26 + w * 0.24)
        const amp = 14 + w * 7
        const speed = now * (0.00038 + w * 0.00014)
        for (let x = 0; x <= width; x += 32) {
          const y =
            baseY +
            Math.sin(x * 0.0038 + speed) * amp +
            Math.cos(x * 0.0019 - speed * 0.7) * 7
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = dark
          ? w === 1
            ? 'rgba(255, 255, 255, 0.06)'
            : 'rgba(212, 212, 216, 0.045)'
          : w === 1
            ? 'rgba(91, 124, 250, 0.075)'
            : 'rgba(217, 119, 6, 0.07)'
        ctx.lineWidth = 1.15
        ctx.stroke()
      }

      // 70%-Transparent Floating Guitar & Music Motifs
      for (const motif of motifs) {
        motif.phase += 0.012 * dtScale
        let proximityBoost = 0

        if (!reducedMotion) {
          if (interactive && pointer.active) {
            const dx = pointer.x - motif.x
            const dy = pointer.y - motif.y
            const dist = Math.hypot(dx, dy)
            if (dist < 210) {
              proximityBoost = 1 - dist / 210
              // Gentle tangential swirl along cursor wave
              motif.vx += (-dy / (dist + 20)) * 0.018 * proximityBoost * dtScale
              motif.vy += (dx / (dist + 20)) * 0.018 * proximityBoost * dtScale
            }
          }

          motif.vx += (motif.baseVx - motif.vx) * 0.02 * dtScale
          motif.vy += (motif.baseVy - motif.vy) * 0.02 * dtScale
          motif.x += motif.vx * dtScale
          motif.y += (motif.vy + Math.sin(motif.phase) * 0.08) * dtScale
          motif.angle += motif.spin * dtScale

          if (motif.x < -50) motif.x = width + 50
          else if (motif.x > width + 50) motif.x = -50
          if (motif.y < -55) motif.y = height + 55
          else if (motif.y > height + 55) motif.y = -55
        }

        drawMotif(ctx, motif, dark, proximityBoost)
      }

      // Velocity-reactive harmonic cursor ribbon
      if (interactive && trail.length > 2) {
        for (let i = 0; i < trail.length - 1; i++) {
          const p1 = trail[i]
          const p2 = trail[i + 1]
          p1.age += dtScale
          const progress = i / trail.length
          const velocityGlow = 1 + Math.min(1.4, p1.speed / 22)
          const alpha = Math.max(
            0,
            (1 - p1.age / 26) * progress * 0.36 * velocityGlow,
          )
          if (alpha <= 0.01) continue

          ctx.beginPath()
          ctx.moveTo(p1.x, p1.y)
          ctx.lineTo(p2.x, p2.y)
          ctx.strokeStyle = dark
            ? `rgba(250, 250, 250, ${Math.min(0.52, alpha).toFixed(3)})`
            : `rgba(217, 119, 6, ${Math.min(0.48, alpha * 0.85).toFixed(3)})`
          ctx.lineWidth = (1.1 + progress * 2.1) * (0.85 + velocityGlow * 0.22)
          ctx.lineCap = 'round'
          ctx.stroke()

          ctx.beginPath()
          ctx.moveTo(p1.x + Math.sin(i * 0.6) * 4, p1.y - 3)
          ctx.lineTo(p2.x + Math.sin((i + 1) * 0.6) * 4, p2.y - 3)
          ctx.strokeStyle = dark
            ? `rgba(161, 161, 170, ${(alpha * 0.42).toFixed(3)})`
            : `rgba(59, 130, 246, ${(alpha * 0.35).toFixed(3)})`
          ctx.lineWidth = 0.85 + progress
          ctx.lineCap = 'round'
          ctx.stroke()
        }
        while (trail.length > 0 && trail[0].age > 26) {
          trail.shift()
        }
      }

      // Dust motes + constellation threads
      const linkDist = 115
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]
        m.phase += 0.018 * dtScale

        if (!reducedMotion) {
          if (interactive && pointer.active) {
            const dx = pointer.x - m.x
            const dy = pointer.y - m.y
            const dist = Math.hypot(dx, dy)
            if (dist > 26 && dist < 210) {
              const pull = ((210 - dist) / 210) * 0.032 * dtScale
              m.vx += (dx / dist) * pull
              m.vy += (dy / dist) * pull
            }
          }

          m.vx += (m.baseVx - m.vx) * 0.024 * dtScale
          m.vy += (m.baseVy - m.vy) * 0.024 * dtScale
          m.x += m.vx * dtScale
          m.y += m.vy * dtScale

          if (m.x < -20) m.x = width + 20
          else if (m.x > width + 20) m.x = -20
          if (m.y < -20) m.y = height + 20
          else if (m.y > height + 20) m.y = -20
        }

        const pulseAlpha = m.alpha * (0.72 + 0.28 * Math.sin(m.phase))
        ctx.beginPath()
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2)
        if (m.hue === 'amber') {
          ctx.fillStyle = dark
            ? `rgba(250, 250, 250, ${(pulseAlpha * 0.82).toFixed(3)})`
            : `rgba(217, 119, 6, ${(pulseAlpha * 0.85).toFixed(3)})`
        } else if (m.hue === 'emerald') {
          ctx.fillStyle = dark
            ? `rgba(212, 212, 216, ${(pulseAlpha * 0.72).toFixed(3)})`
            : `rgba(22, 163, 74, ${(pulseAlpha * 0.58).toFixed(3)})`
        } else {
          ctx.fillStyle = dark
            ? `rgba(161, 161, 170, ${(pulseAlpha * 0.65).toFixed(3)})`
            : `rgba(59, 130, 246, ${(pulseAlpha * 0.55).toFixed(3)})`
        }
        ctx.fill()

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
              ? `rgba(255, 255, 255, ${(strength * 0.11).toFixed(3)})`
              : `rgba(217, 119, 6, ${(strength * 0.1).toFixed(3)})`
            ctx.lineWidth = 0.75
            ctx.stroke()
          }
        }
      }

      // Multi-ring refractive acoustic shockwaves
      for (let r = ripples.length - 1; r >= 0; r--) {
        const rip = ripples[r]
        rip.radius += 3.3 * dtScale
        const progress = rip.radius / rip.maxRadius
        const alpha = Math.max(0, rip.alpha * (1 - progress))
        if (progress >= 1 || alpha <= 0.01) {
          ripples.splice(r, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2)
        if (rip.tone === 'amber') {
          ctx.strokeStyle = dark
            ? `rgba(250, 250, 250, ${alpha.toFixed(3)})`
            : `rgba(217, 119, 6, ${alpha.toFixed(3)})`
        } else if (rip.tone === 'emerald') {
          ctx.strokeStyle = dark
            ? `rgba(212, 212, 216, ${alpha.toFixed(3)})`
            : `rgba(22, 163, 74, ${alpha.toFixed(3)})`
        } else {
          ctx.strokeStyle = dark
            ? `rgba(161, 161, 170, ${alpha.toFixed(3)})`
            : `rgba(59, 130, 246, ${alpha.toFixed(3)})`
        }
        ctx.lineWidth = 1.65 * (1 - progress * 0.5)
        ctx.stroke()
      }

      // Floating musical sparks
      for (let s = sparks.length - 1; s >= 0; s--) {
        const sp = sparks[s]
        sp.life += dtScale
        sp.x += sp.vx * dtScale
        sp.y += sp.vy * dtScale
        sp.vy -= 0.014 * dtScale
        sp.vx *= 0.982
        const ratio = 1 - sp.life / sp.maxLife
        if (ratio <= 0.02) {
          sparks.splice(s, 1)
          continue
        }
        ctx.save()
        ctx.font = `600 ${Math.round(sp.size)}px system-ui, -apple-system, sans-serif`
        ctx.fillStyle = dark
          ? `rgba(250, 250, 250, ${(ratio * 0.85).toFixed(3)})`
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
