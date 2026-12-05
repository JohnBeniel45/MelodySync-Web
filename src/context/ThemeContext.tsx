import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { playThemeTransitionChime } from '../audio/chordSynth'
import { ThemeTransitionOverlay } from '../components/ui/ThemeTransitionOverlay'
import type { ThemeMode } from '../types/melodysync'
import { ThemeContext, type ThemeWaveOrigin } from './themeContextDef'

const THEME_STORAGE_KEY = 'melodysync_theme_mode'

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme)
  const [wave, setWave] = useState<{
    id: number
    x: number
    y: number
    toTheme: ThemeMode
  } | null>(null)
  const waveTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', theme)
    root.classList.toggle('dark', theme === 'dark')
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)

    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#09090B' : '#F8F9FA')
    }
  }, [theme])

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current)
      }
    }
  }, [])

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode)
  }, [])

  const toggleTheme = useCallback(
    (origin?: ThemeWaveOrigin) => {
      const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark'
      const x = origin?.x ?? (typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400)
      const y = origin?.y ?? (typeof window !== 'undefined' ? window.innerHeight * 0.5 : 300)

      setWave({ id: Date.now(), x, y, toTheme: nextTheme })
      if (waveTimerRef.current !== null) {
        window.clearTimeout(waveTimerRef.current)
      }
      waveTimerRef.current = window.setTimeout(() => {
        setWave(null)
      }, 950)

      void playThemeTransitionChime(nextTheme === 'dark')
      setThemeState(nextTheme)
    },
    [theme],
  )

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
      <ThemeTransitionOverlay wave={wave} />
    </ThemeContext.Provider>
  )
}
