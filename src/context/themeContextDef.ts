import { createContext } from 'react'
import type { ThemeMode } from '../types/melodysync'

export interface ThemeWaveOrigin {
  x: number
  y: number
}

export interface ThemeContextValue {
  theme: ThemeMode
  isDark: boolean
  setTheme: (mode: ThemeMode) => void
  toggleTheme: (origin?: ThemeWaveOrigin) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
